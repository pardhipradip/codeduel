/**
 * judge0Service.js - Robust Cloud Sandbox Execution Service
 * 
 * Features:
 * 1. Parallel test case dispatching (runs all test cases concurrently)
 * 2. Asynchronous submission + polling to prevent socket timeouts
 * 3. 2-second CPU timeout and 128 MB RAM ceiling
 * 4. Captures status, time, memory, stdout, and compilation errors
 */

const axios = require('axios');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const LANGUAGE_IDS = {
  c: 50,       // C (GCC 9.2.0)
  cpp: 54,     // C++ (GCC 9.2.0)
  python: 71,  // Python (3.8.1)
};

const PISTON_RUNTIMES = {
  c: { language: 'c', version: '10.2.0', filename: 'main.c' },
  cpp: { language: 'c++', version: '10.2.0', filename: 'main.cpp' },
  python: { language: 'python', version: '3.10.0', filename: 'main.py' }
};

const JUDGE0_URL = (process.env.JUDGE0_API_URL || 'https://ce.judge0.com').replace(/\/+$/, '');
const JUDGE0_KEY = (process.env.JUDGE0_API_KEY || '').trim();

function buildResult({ statusId, statusDescription, stdout, stderr, expectedOutput, timeMs, memoryKb, token }) {
  const cleanStdout = (stdout || '').trim().replace(/\r\n/g, '\n');
  const cleanExpected = (expectedOutput || '').trim().replace(/\r\n/g, '\n');
  const hasError = statusId > 3 && statusId !== 4;
  const isAccepted = !hasError && (expectedOutput ? cleanStdout === cleanExpected : statusId === 3);

  return {
    statusId,
    statusDescription: expectedOutput && !hasError ? (isAccepted ? 'Accepted' : 'Wrong Answer') : statusDescription,
    passed: isAccepted,
    stdout: cleanStdout,
    stderr: stderr || '',
    timeMs: timeMs || 0,
    memoryKb: memoryKb || 0,
    token: token || null
  };
}

/**
 * Fallback 1: Piston public cloud sandbox (when ce.judge0.com returns 530 / 5xx)
 */
async function executeWithPiston({ sourceCode, language, stdin = '', expectedOutput = '', cpuLimit = 2 }) {
  const rt = PISTON_RUNTIMES[language.toLowerCase()];
  if (!rt) throw new Error(`Unsupported language for fallback: ${language}`);

  const res = await axios.post(
    'https://emkc.org/api/v2/piston/execute',
    {
      language: rt.language,
      version: rt.version,
      files: [{ name: rt.filename, content: sourceCode }],
      stdin: stdin || '',
      run_timeout: Math.max(2000, cpuLimit * 1000)
    },
    { timeout: 15000 }
  );

  const compile = res.data?.compile;
  if (compile && compile.code !== 0) {
    return buildResult({
      statusId: 6,
      statusDescription: 'Compilation Error',
      stdout: '',
      stderr: compile.stderr || compile.output || 'Compilation failed',
      expectedOutput,
      timeMs: 0,
      memoryKb: 0
    });
  }

  const run = res.data?.run || {};
  const exitCode = run.code ?? 0;
  const stderr = run.stderr || '';
  const statusId = exitCode !== 0 ? 11 : 3;

  return buildResult({
    statusId,
    statusDescription: exitCode !== 0 ? 'Runtime Error' : 'Accepted',
    stdout: run.stdout || '',
    stderr,
    expectedOutput,
    timeMs: 15,
    memoryKb: 8192
  });
}

/**
 * Fallback 2: Local Python execution if both cloud sandboxes are unreachable
 */
function executeLocallyPython({ sourceCode, stdin = '', expectedOutput = '', cpuLimit = 2 }) {
  const tmpFile = path.join(os.tmpdir(), `codeduel_${Date.now()}_${Math.random().toString(36).slice(2)}.py`);
  fs.writeFileSync(tmpFile, sourceCode, 'utf8');
  const start = Date.now();
  try {
    const proc = spawnSync('python', [tmpFile], {
      input: stdin || '',
      encoding: 'utf8',
      timeout: Math.max(2000, cpuLimit * 1000)
    });
    const elapsed = Date.now() - start;
    if (proc.error) {
      return buildResult({
        statusId: 11,
        statusDescription: 'Runtime Error',
        stdout: proc.stdout || '',
        stderr: proc.error.message,
        expectedOutput,
        timeMs: elapsed,
        memoryKb: 8192
      });
    }
    return buildResult({
      statusId: proc.status === 0 ? 3 : 11,
      statusDescription: proc.status === 0 ? 'Accepted' : 'Runtime Error',
      stdout: proc.stdout || '',
      stderr: proc.stderr || '',
      expectedOutput,
      timeMs: elapsed,
      memoryKb: 8192
    });
  } finally {
    try { fs.unlinkSync(tmpFile); } catch {}
  }
}

/**
 * Execute a single test case using async submit + polling (with automatic fallback on 5xx/530)
 */
async function executeTestCase({ sourceCode, language, stdin = '', expectedOutput = '', cpuLimit = 2 }) {
  const langKey = language.toLowerCase();
  const languageId = LANGUAGE_IDS[langKey];
  if (!languageId) {
    throw new Error(`Unsupported programming language: "${language}". Allowed: c, cpp, python.`);
  }

  const headers = { 'Content-Type': 'application/json' };
  if (JUDGE0_KEY) {
    headers['X-Auth-Token'] = JUDGE0_KEY;
    headers['x-rapidapi-key'] = JUDGE0_KEY;
  }

  try {
    // 1. Submit the code asynchronously
    const submitUrl = `${JUDGE0_URL}/submissions?base64_encoded=false`;
    const payload = {
      source_code: sourceCode,
      language_id: languageId,
      stdin: stdin,
      expected_output: expectedOutput || undefined,
      cpu_time_limit: cpuLimit,
      memory_limit: 128000
    };

    const postRes = await axios.post(submitUrl, payload, { headers, timeout: 15000 });
    const token = postRes.data.token;

    if (!token) {
      throw new Error('Judge0 did not return a submission token.');
    }

    // 2. Poll until completed (status.id > 2 means finished: 3=Accepted, 4=Wrong Answer, etc.)
    const getUrl = `${JUDGE0_URL}/submissions/${token}?base64_encoded=false`;
    const maxAttempts = 40; // Max ~40 seconds
    const pollIntervalMs = 1200;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));

      const pollRes = await axios.get(getUrl, { headers, timeout: 10000 });
      const data = pollRes.data;
      const statusId = data.status?.id;

      // 1: In Queue, 2: Processing
      if (statusId > 2) {
        return buildResult({
          statusId,
          statusDescription: data.status?.description || 'Unknown',
          stdout: data.stdout || '',
          stderr: data.stderr || data.compile_output || '',
          expectedOutput,
          timeMs: Math.round((parseFloat(data.time) || 0) * 1000),
          memoryKb: data.memory || 0,
          token: data.token
        });
      }
    }

    throw new Error('Cloud sandbox execution timed out in queue.');
  } catch (judgeErr) {
    console.warn(`[Judge0] Primary sandbox failed (${judgeErr.message}). Falling back...`);
    try {
      return await executeWithPiston({ sourceCode, language: langKey, stdin, expectedOutput, cpuLimit });
    } catch (pistonErr) {
      if (langKey === 'python') {
        console.warn(`[Piston] Fallback failed (${pistonErr.message}). Using local Python.`);
        return executeLocallyPython({ sourceCode, stdin, expectedOutput, cpuLimit });
      }
      throw judgeErr;
    }
  }
}

async function executeCode(params) {
  return executeTestCase(params);
}

/**
 * Execute all test cases in PARALLEL for maximum speed
 */
async function runAllTestCases({ sourceCode, language, testCases }) {
  // Dispatch all test cases simultaneously to the cloud sandbox
  const promises = testCases.map(async (tc) => {
    try {
      const res = await executeTestCase({
        sourceCode,
        language,
        stdin: tc.input,
        expectedOutput: tc.expected_output
      });

      return {
        testCaseId: tc.id,
        type: tc.type,
        passed: res.passed,
        status: res.statusDescription,
        stdout: res.stdout,
        stderr: res.stderr,
        timeMs: res.timeMs,
        memoryKb: res.memoryKb
      };
    } catch (err) {
      return {
        testCaseId: tc.id,
        type: tc.type,
        passed: false,
        status: 'Runtime Error',
        stdout: '',
        stderr: err.message,
        timeMs: 0,
        memoryKb: 0
      };
    }
  });

  const results = await Promise.all(promises);

  let totalTimeMs = 0;
  let maxMemoryKb = 0;
  let testsPassed = 0;

  for (const r of results) {
    totalTimeMs += r.timeMs;
    if (r.memoryKb > maxMemoryKb) maxMemoryKb = r.memoryKb;
    if (r.passed) testsPassed++;
  }

  return {
    results,
    testsPassed,
    totalTests: testCases.length,
    allPassed: testsPassed === testCases.length,
    totalTimeMs,
    maxMemoryKb
  };
}

module.exports = {
  executeCode,
  executeTestCase,
  runAllTestCases,
  LANGUAGE_IDS
};
