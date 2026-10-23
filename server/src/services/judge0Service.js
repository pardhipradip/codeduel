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

const LANGUAGE_IDS = {
  c: 50,       // C (GCC 9.2.0)
  cpp: 54,     // C++ (GCC 9.2.0)
  python: 71,  // Python (3.8.1)
};

const JUDGE0_URL = (process.env.JUDGE0_API_URL || 'https://ce.judge0.com').replace(/\/+$/, '');
const JUDGE0_KEY = (process.env.JUDGE0_API_KEY || '').trim();

/**
 * Execute a single test case using async submit + polling
 */
async function executeTestCase({ sourceCode, language, stdin = '', expectedOutput = '', cpuLimit = 2 }) {
  const languageId = LANGUAGE_IDS[language.toLowerCase()];
  if (!languageId) {
    throw new Error(`Unsupported programming language: "${language}". Allowed: c, cpp, python.`);
  }

  const headers = { 'Content-Type': 'application/json' };
  if (JUDGE0_KEY) {
    headers['X-Auth-Token'] = JUDGE0_KEY;
    headers['x-rapidapi-key'] = JUDGE0_KEY;
  }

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
      const rawStdout = data.stdout || '';
      const cleanStdout = rawStdout.trim().replace(/\r\n/g, '\n');
      const cleanExpected = (expectedOutput || '').trim().replace(/\r\n/g, '\n');

      const isAccepted = statusId === 3 || (expectedOutput ? cleanStdout === cleanExpected : true);

      return {
        statusId,
        statusDescription: data.status?.description || 'Unknown',
        passed: isAccepted,
        stdout: cleanStdout,
        stderr: data.stderr || data.compile_output || '',
        timeMs: Math.round((parseFloat(data.time) || 0) * 1000),
        memoryKb: data.memory || 0,
        token: data.token
      };
    }
  }

  throw new Error('Cloud sandbox execution timed out in queue.');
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
  executeTestCase,
  runAllTestCases,
  LANGUAGE_IDS
};
