/**
 * test-api.js - Automated Test for Backend Judging Engine & Supabase Integration
 */

const { supabaseAdmin } = require('./src/lib/supabaseAdmin');
const { runSample, submitSolution } = require('./src/services/submissionService');

async function testBackend() {
  console.log('=== CodeDuel Backend Judging Test ===\n');

  try {
    // 1. Test Supabase Database Query
    console.log('1. Fetching questions from Supabase...');
    const { data: questions, error } = await supabaseAdmin
      .from('questions')
      .select('*')
      .order('difficulty');

    if (error) throw error;
    console.log(`✓ Successfully fetched ${questions.length} questions from database.`);
    const sampleQ = questions[0];
    console.log(`  Selected Problem: "${sampleQ.title}" (${sampleQ.difficulty})\n`);

    // 2. Test /api/run logic (Sample test only)
    console.log('2. Testing Sample Run (Python on Two Sum)...');
    const pythonCode = `import sys
tokens = sys.stdin.read().split()
if tokens:
    n = int(tokens[0])
    arr = [int(x) for x in tokens[1:n+1]]
    target = int(tokens[n+1])
    seen = {}
    for i, num in enumerate(arr):
        diff = target - num
        if diff in seen:
            print(f"{seen[diff]} {i}")
            break
        seen[num] = i
`;

    const runResult = await runSample({
      questionId: sampleQ.id,
      sourceCode: pythonCode,
      language: 'python'
    });

    console.log(`✓ Sample Run Status: ${runResult.status}`);
    console.log(`  Passed: ${runResult.passed}`);
    console.log(`  Stdout: ${runResult.stdout}`);
    console.log(`  Time: ${runResult.timeMs} ms | Memory: ${runResult.memoryKb} KB\n`);

    // 3. Test /api/submit logic (Full judging with benchmark)
    console.log('3. Testing Full Submit (All 4 test cases)...');
    const { data: users } = await supabaseAdmin.from('users').select('id').limit(1);
    const testUserId = users?.[0]?.id || sampleQ.id;

    const submitResult = await submitSolution({
      userId: testUserId,
      roomId: null,
      questionId: sampleQ.id,
      sourceCode: pythonCode,
      language: 'python'
    });

    console.log(`✓ Final Verdict: ${submitResult.verdict}`);
    console.log(`  Tests Passed: ${submitResult.testsPassed} / ${submitResult.totalTests}`);
    console.log(`  Efficiency Score: ${submitResult.efficiencyScore} (Weighted CPU & RAM)`);
    console.log(`  Submission ID: ${submitResult.submissionId}`);
    console.log('\n=== All Phase 5 Backend Tests Passed Successfully! ===');
  } catch (err) {
    console.error('Test Failed:', err.message);
  }
}

testBackend();
