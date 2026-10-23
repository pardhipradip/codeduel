/**
 * judge0Service.js - Cloud Sandbox Execution Service
 * 
 * What it does:
 * 1. Takes user code (C, C++, or Python) and test case inputs (stdin)
 * 2. Forwards execution to the isolated cloud Judge0 container sandbox
 * 3. Enforces strict safety limits (2-second CPU timeout, 128 MB RAM ceiling)
 * 4. Captures execution status, standard output, execution time, and memory usage
 */

const axios = require('axios');

// Supported language IDs in Judge0 CE
const LANGUAGE_IDS = {
  c: 50,       // C (GCC 9.2.0)
  cpp: 54,     // C++ (GCC 9.2.0)
  python: 71,  // Python (3.8.1)
};

const JUDGE0_URL = process.env.JUDGE0_API_URL || 'https://ce.judge0.com';
const JUDGE0_KEY = process.env.JUDGE0_API_KEY || '';

/**
 * Execute a single test case inside the cloud sandbox
 */
async function executeTestCase({ sourceCode, language, stdin = '', expectedOutput = '', cpuLimit = 2 }) {
  const languageId = LANGUAGE_IDS[language.toLowerCase()];
  if (!languageId) {
    throw new Error(`Unsupported programming language: "${language}". Allowed: c, cpp, python.`);
  }

  const endpoint = `${JUDGE0_URL.replace(/\/+$/, '')}/submissions?base64_encoded=false&wait=true`;
  
  const headers = {
    'Content-Type': 'application/json'
  };
  if (JUDGE0_KEY) {
    headers['X-Auth-Token'] = JUDGE0_KEY;
    headers['x-rapidapi-key'] = JUDGE0_KEY;
  }

  const payload = {
    source_code: sourceCode,
    language_id: languageId,
    stdin: stdin,
    expected_output: expectedOutput,
    cpu_time_limit: cpuLimit, // 2-second timeout protects against infinite loops
    memory_limit: 128000,     // 128 MB memory limit
    enable_network: false     // Sandbox network isolation protects against abuse
  };

  try {
    const response = await axios.post(endpoint, payload, { headers, timeout: 15000 });
    const data = response.data;

    // Normalize output strings for clean comparison
    const rawStdout = data.stdout || '';
    const cleanStdout = rawStdout.trim().replace(/\r\n/g, '\n');
    const cleanExpected = (expectedOutput || '').trim().replace(/\r\n/g, '\n');

    // Status ID 3 means 'Accepted' in Judge0
    const isAccepted = data.status?.id === 3 || (expectedOutput ? cleanStdout === cleanExpected : true);

    return {
      statusId: data.status?.id,
      statusDescription: data.status?.description || 'Unknown',
      passed: isAccepted,
      stdout: cleanStdout,
      stderr: data.stderr || data.compile_output || '',
      timeMs: Math.round((parseFloat(data.time) || 0) * 1000),
      memoryKb: data.memory || 0,
      token: data.token
    };
  } catch (error) {
    console.error('[judge0Service] Execution failed:', error.response?.data || error.message);
    throw new Error(error.response?.data?.message || 'Cloud code sandbox failed to respond.');
  }
}

/**
 * Run code against multiple test cases sequentially
 */
async function runAllTestCases({ sourceCode, language, testCases }) {
  const results = [];
  let totalTimeMs = 0;
  let maxMemoryKb = 0;
  let testsPassed = 0;

  for (const tc of testCases) {
    const res = await executeTestCase({
      sourceCode,
      language,
      stdin: tc.input,
      expectedOutput: tc.expected_output
    });

    results.push({
      testCaseId: tc.id,
      type: tc.type,
      passed: res.passed,
      status: res.statusDescription,
      stdout: res.stdout,
      stderr: res.stderr,
      timeMs: res.timeMs,
      memoryKb: res.memoryKb
    });

    totalTimeMs += res.timeMs;
    if (res.memoryKb > maxMemoryKb) maxMemoryKb = res.memoryKb;
    if (res.passed) testsPassed++;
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
