/**
 * submissionService.js - Code Judging & Evaluation Engine
 * 
 * What it does:
 * 1. Fetches sample test cases for quick in-browser verification (/api/run)
 * 2. Fetches full test suites (sample + hidden + benchmark) for judging (/api/submit)
 * 3. Evaluates correctness, time, memory, and calculates empirical efficiency scores
 * 4. Saves submission records into the Supabase database
 */

const { supabaseAdmin } = require('../lib/supabaseAdmin');
const { executeTestCase, runAllTestCases } = require('./judge0Service');

/**
 * Run code against only the sample test case (not counted towards match standings)
 */
async function runSample({ questionId, sourceCode, language }) {
  // Fetch sample test case
  const { data: testCase, error } = await supabaseAdmin
    .from('test_cases')
    .select('*')
    .eq('question_id', questionId)
    .eq('type', 'sample')
    .single();

  if (error || !testCase) {
    throw new Error('Sample test case not found for this problem.');
  }

  // Execute in cloud sandbox
  const result = await executeTestCase({
    sourceCode,
    language,
    stdin: testCase.input,
    expectedOutput: testCase.expected_output
  });

  return {
    passed: result.passed,
    status: result.statusDescription,
    stdout: result.stdout,
    stderr: result.stderr,
    timeMs: result.timeMs,
    memoryKb: result.memoryKb,
    sampleInput: testCase.input,
    expectedOutput: testCase.expected_output
  };
}

/**
 * Full submission: runs sample, hidden, and large benchmark test cases
 */
async function submitSolution({ userId, roomId, questionId, sourceCode, language }) {
  // 1. Fetch all test cases for this question
  const { data: testCases, error } = await supabaseAdmin
    .from('test_cases')
    .select('*')
    .eq('question_id', questionId)
    .order('type', { ascending: false }); // 'sample', 'hidden', 'benchmark'

  if (error || !testCases || testCases.length === 0) {
    throw new Error('Test cases not found for this problem.');
  }

  // 2. Execute all test cases through Judge0
  const evaluation = await runAllTestCases({
    sourceCode,
    language,
    testCases
  });

  // 3. Separate standard tests from benchmark test
  const regularTests = evaluation.results.filter(r => r.type !== 'benchmark');
  const regularPassed = regularTests.filter(r => r.passed).length;
  const sampleTests = regularTests.filter(r => r.type === 'sample');
  const samplePassed = sampleTests.length === 0 || sampleTests.every(r => r.passed);
  const benchmarkResult = evaluation.results.find(r => r.type === 'benchmark');

  // 4. Calculate Efficiency Score (Section 7 formula: 70% time + 30% memory weight)
  // Lower is better (fewer ms, less RAM)
  const benchTime = benchmarkResult ? benchmarkResult.timeMs : evaluation.totalTimeMs;
  const benchMemoryMb = (benchmarkResult ? benchmarkResult.memoryKb : evaluation.maxMemoryKb) / 1024;
  const efficiencyScore = Math.round((0.7 * benchTime + 0.3 * benchMemoryMb) * 100) / 100;

  // 5. Determine overall verdict
  let verdict = 'Accepted';
  if (!samplePassed) {
    verdict = 'Sample Failed';
  } else {
    const firstFailed = evaluation.results.find(r => !r.passed);
    if (firstFailed) {
      verdict = firstFailed.status || 'Wrong Answer';
    }
  }

  // Contest acceptance rule: must pass the sample (run) test AND at least 1 test case
  const contestAccepted = samplePassed && regularPassed >= 1;

  // 6. Save submission record into database
  const submissionData = {
    room_id: roomId || null,
    user_id: userId,
    question_id: questionId,
    code: sourceCode,
    language: language.toLowerCase(),
    tests_passed: regularPassed,
    total_tests: regularTests.length,
    exec_time_ms: evaluation.totalTimeMs,
    memory_kb: evaluation.maxMemoryKb,
    efficiency_score: efficiencyScore,
    verdict: verdict
  };

  const { data: savedSubmission, error: saveError } = await supabaseAdmin
    .from('submissions')
    .insert([submissionData])
    .select('*')
    .single();

  if (saveError) {
    console.error('[submissionService] Failed to save submission:', saveError);
  }

  // If this was a contest and all tests passed (student auto-exits), check if 0 active students remain after 5 min
  if (roomId && verdict === 'Accepted' && regularTests.length > 0 && regularPassed >= regularTests.length) {
    try {
      const { checkAndAutoFinalizeContest } = require('./roomService');
      await checkAndAutoFinalizeContest(roomId);
    } catch (e) {
      // Non-fatal
    }
  }

  return {
    submissionId: savedSubmission?.id,
    verdict,
    samplePassed,
    contestAccepted,
    testsPassed: regularPassed,
    totalTests: regularTests.length,
    execTimeMs: evaluation.totalTimeMs,
    memoryKb: evaluation.maxMemoryKb,
    efficiencyScore,
    results: evaluation.results.map(r => ({
      type: r.type,
      passed: r.passed,
      status: r.status,
      timeMs: r.timeMs,
      // Hide stdout/stderr for hidden tests to prevent cheating leaks
      stdout: r.type === 'sample' ? r.stdout : undefined,
      stderr: r.type === 'sample' ? r.stderr : undefined
    }))
  };
}

module.exports = {
  runSample,
  submitSolution
};
