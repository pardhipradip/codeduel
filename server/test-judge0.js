const axios = require('axios');

async function testJudge0() {
  const endpoint = 'https://ce.judge0.com/submissions?base64_encoded=false&wait=true';

  console.log('Testing Judge0 Cloud Execution on:', endpoint);

  // 1. Test Python (language_id: 71)
  console.log('\n--- 1. Testing Python ---');
  try {
    const pyRes = await axios.post(endpoint, {
      source_code: 'import sys\nname = sys.stdin.read().strip()\nprint(f"Hello {name} from Python Cloud Sandbox!")',
      language_id: 71,
      stdin: 'CodeDuel'
    });
    console.log('Status:', pyRes.data.status?.description);
    console.log('Stdout:', pyRes.data.stdout?.trim());
    console.log('Execution Time:', pyRes.data.time, 's');
    console.log('Memory Used:', pyRes.data.memory, 'KB');
  } catch (err) {
    console.error('Python execution error:', err.response?.data || err.message);
  }

  // 2. Test C (GCC 9.2.0, language_id: 50)
  console.log('\n--- 2. Testing C ---');
  try {
    const cRes = await axios.post(endpoint, {
      source_code: '#include <stdio.h>\nint main() {\n    char s[50];\n    if (scanf("%s", s) == 1) {\n        printf("Hello %s from C Sandbox!\\n", s);\n    }\n    return 0;\n}',
      language_id: 50,
      stdin: 'CodeDuel'
    });
    console.log('Status:', cRes.data.status?.description);
    console.log('Stdout:', cRes.data.stdout?.trim());
    console.log('Execution Time:', cRes.data.time, 's');
    console.log('Memory Used:', cRes.data.memory, 'KB');
  } catch (err) {
    console.error('C execution error:', err.response?.data || err.message);
  }

  // 3. Test C++ (GCC 9.2.0, language_id: 54)
  console.log('\n--- 3. Testing C++ ---');
  try {
    const cppRes = await axios.post(endpoint, {
      source_code: '#include <iostream>\n#include <string>\nusing namespace std;\nint main() {\n    string s;\n    if (cin >> s) {\n        cout << "Hello " << s << " from C++ Sandbox!" << endl;\n    }\n    return 0;\n}',
      language_id: 54,
      stdin: 'CodeDuel'
    });
    console.log('Status:', cppRes.data.status?.description);
    console.log('Stdout:', cppRes.data.stdout?.trim());
    console.log('Execution Time:', cppRes.data.time, 's');
    console.log('Memory Used:', cppRes.data.memory, 'KB');
  } catch (err) {
    console.error('C++ execution error:', err.response?.data || err.message);
  }
}

testJudge0();
