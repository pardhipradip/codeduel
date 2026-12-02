import React, { useState } from 'react';
import Editor from '@monaco-editor/react';
import { Play, Loader2, Terminal, RotateCcw, Code } from 'lucide-react';
import { apiRequest } from '../lib/api';

const STARTER_TEMPLATES = {
  python: `# Python 3.8+ Code Editor
def main():
    print("Hello, CodeDuel!")

if __name__ == '__main__':
    main()
`,
  c: `// C (GCC 9.2) Code Editor
#include <stdio.h>

int main() {
    printf("Hello, CodeDuel!\\n");
    return 0;
}
`,
  cpp: `// C++ (G++ 9.2) Code Editor
#include <iostream>
using namespace std;

int main() {
    cout << "Hello, CodeDuel!" << endl;
    return 0;
}
`
};

const MONACO_LANGUAGES = {
  python: 'python',
  c: 'c',
  cpp: 'cpp'
};

export default function Practice() {
  const [language, setLanguage] = useState('python');
  const [sourceCode, setSourceCode] = useState(STARTER_TEMPLATES.python);
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState(null);
  const [error, setError] = useState('');

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    setSourceCode(STARTER_TEMPLATES[newLang]);
    setOutput(null);
    setError('');
  };

  const handleRunCode = async () => {
    setRunning(true);
    setError('');
    setOutput(null);

    try {
      const data = await apiRequest('/api/run-custom', {
        method: 'POST',
        body: JSON.stringify({
          sourceCode,
          language,
          stdin
        })
      });
      setOutput(data);
    } catch (err) {
      setError(err.message || 'Execution failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-[calc(100vh-61px)] bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Top Toolbar (Always Visible) */}
      <div className="shrink-0 bg-slate-900 border-b border-slate-800 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-600/20 border border-emerald-500/30 rounded-lg">
            <Code className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white">Online Code Editor</h1>
            <p className="text-[11px] text-slate-400">
              Select a programming language, write code freely, and compile &amp; run with custom input.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="practice-lang" className="text-xs text-slate-400 font-semibold">
              Language:
            </label>
            <select
              id="practice-lang"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-white text-xs font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-500"
            >
              <option value="python">Python (3.8.1)</option>
              <option value="c">C (GCC 9.2)</option>
              <option value="cpp">C++ (G++ 9.2)</option>
            </select>
          </div>

          <button
            onClick={() => setSourceCode(STARTER_TEMPLATES[language])}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg border border-slate-700 flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>

          <button
            onClick={handleRunCode}
            disabled={running}
            className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-md shadow-emerald-600/30 flex items-center gap-1.5 transition-all"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-white" />}
            Compile &amp; Run
          </button>
        </div>
      </div>

      {/* Main Editor */}
      <div className="flex-1 min-h-0 border-b border-slate-800">
        <Editor
          height="100%"
          language={MONACO_LANGUAGES[language] || 'python'}
          value={sourceCode}
          onChange={(val) => setSourceCode(val || '')}
          theme="vs-dark"
          options={{
            fontSize: 14,
            fontFamily: 'Fira Code, Menlo, Monaco, monospace',
            minimap: { enabled: false },
            automaticLayout: true
          }}
        />
      </div>

      {/* Bottom Input & Output Console */}
      <div className="shrink-0 grid grid-cols-1 md:grid-cols-2 bg-slate-950 h-52">
        {/* Custom Input (stdin) */}
        <div className="border-b md:border-b-0 md:border-r border-slate-800 p-4 flex flex-col">
          <label className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
            Custom Input (stdin)
          </label>
          <textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            placeholder="Enter optional program input here..."
            className="flex-1 bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-200 placeholder-slate-600 resize-none focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Output Console */}
        <div className="p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-emerald-400" /> Output Console
            </span>
            {output && (
              <span className="text-[11px] font-mono text-slate-400">
                {output.status} &bull; {output.timeMs} ms &bull; {output.memoryKb} KB
              </span>
            )}
          </div>

          <div className="flex-1 bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-xs font-mono overflow-y-auto whitespace-pre-wrap">
            {running ? (
              <span className="text-indigo-400">Running code in cloud sandbox...</span>
            ) : error ? (
              <span className="text-red-400">{error}</span>
            ) : output ? (
              <>
                {output.stdout && <div className="text-emerald-300">{output.stdout}</div>}
                {output.stderr && <div className="text-red-400 mt-1">{output.stderr}</div>}
                {output.compileOutput && <div className="text-amber-400 mt-1">{output.compileOutput}</div>}
                {!output.stdout && !output.stderr && !output.compileOutput && (
                  <span className="text-slate-500">(Program finished with no output)</span>
                )}
              </>
            ) : (
              <span className="text-slate-600">Click &quot;Compile &amp; Run&quot; to see your program output here.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
