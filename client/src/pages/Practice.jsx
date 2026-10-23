import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import confetti from 'canvas-confetti';
import { 
  Play, 
  Send, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Cpu, 
  Code2, 
  Terminal, 
  ChevronDown, 
  RotateCcw,
  AlertTriangle,
  Loader2,
  Sparkles
} from 'lucide-react';
import { apiRequest } from '../lib/api';

// Starter code templates per language
const STARTER_TEMPLATES = {
  python: `# Python 3.8+ Solution
import sys

def solve():
    input_data = sys.stdin.read().split()
    if not input_data:
        return
    # Write your solution here

if __name__ == '__main__':
    solve()
`,
  c: `// C (GCC 9.2) Solution
#include <stdio.h>
#include <stdlib.h>

int main() {
    // Read input from standard input (stdin)
    
    return 0;
}
`,
  cpp: `// C++ (G++ 9.2) Solution
#include <iostream>
#include <vector>
#include <string>
#include <algorithm>

using namespace std;

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);

    // Read input from standard input (cin)

    return 0;
}
`
};

export default function Practice() {
  const { questionId } = useParams();
  const navigate = useNavigate();

  // Questions state
  const [questions, setQuestions] = useState([]);
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [loadingQuestions, setLoadingQuestions] = useState(true);

  // Editor state
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState(STARTER_TEMPLATES.python);

  // Execution state
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('results'); // 'results' | 'console'
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [apiError, setApiError] = useState('');

  // 1. Fetch Question Catalog on mount
  useEffect(() => {
    async function loadQuestions() {
      try {
        setLoadingQuestions(true);
        const data = await apiRequest('/api/questions');
        setQuestions(data.questions || []);
        
        // Select question from URL param or default to first
        if (data.questions && data.questions.length > 0) {
          const found = questionId 
            ? data.questions.find(q => q.id === questionId) 
            : data.questions[0];
          setSelectedQuestion(found || data.questions[0]);
        }
      } catch (err) {
        console.error('Failed to load questions:', err);
        setApiError(err.message);
      } finally {
        setLoadingQuestions(false);
      }
    }
    loadQuestions();
  }, [questionId]);

  // Handle switching language
  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    // Set starter code for the new language
    setCode(STARTER_TEMPLATES[newLang]);
  };

  // Reset code to starter template
  const handleResetCode = () => {
    if (window.confirm('Reset editor to initial template? Your current code will be lost.')) {
      setCode(STARTER_TEMPLATES[language]);
    }
  };

  // 2. Handle Run (Sample test only)
  const handleRunSample = async () => {
    if (!selectedQuestion) return;
    setRunning(true);
    setApiError('');
    setRunResult(null);
    setSubmitResult(null);
    setActiveTab('results');

    try {
      const data = await apiRequest('/api/run', {
        method: 'POST',
        body: JSON.stringify({
          questionId: selectedQuestion.id,
          sourceCode: code,
          language
        })
      });
      setRunResult(data);
    } catch (err) {
      console.error('Run failed:', err);
      setApiError(err.message);
    } finally {
      setRunning(false);
    }
  };

  // 3. Handle Submit (Full judging across all test cases)
  const handleSubmitSolution = async () => {
    if (!selectedQuestion) return;
    setSubmitting(true);
    setApiError('');
    setRunResult(null);
    setSubmitResult(null);
    setActiveTab('results');

    try {
      const data = await apiRequest('/api/submit', {
        method: 'POST',
        body: JSON.stringify({
          questionId: selectedQuestion.id,
          sourceCode: code,
          language
        })
      });
      setSubmitResult(data);

      // Trigger celebration confetti on Accepted verdict!
      if (data.verdict === 'Accepted') {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      }
    } catch (err) {
      console.error('Submit failed:', err);
      setApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingQuestions) {
    return (
      <div className="flex-1 bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <p className="text-xs font-mono">Loading problem catalog from cloud...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Top Problem Selection Bar */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Code2 className="w-5 h-5 text-indigo-400" />
          <div className="relative">
            <select
              value={selectedQuestion?.id || ''}
              onChange={(e) => {
                const q = questions.find(item => item.id === e.target.value);
                if (q) {
                  setSelectedQuestion(q);
                  navigate(`/practice/${q.id}`);
                  setRunResult(null);
                  setSubmitResult(null);
                }
              }}
              className="bg-slate-950 border border-slate-800 text-white font-bold text-sm rounded-lg px-3 py-1.5 pr-8 focus:outline-none focus:border-indigo-500 cursor-pointer appearance-none"
            >
              {questions.map((q, idx) => (
                <option key={q.id} value={q.id}>
                  {idx + 1}. {q.title} ({q.difficulty})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          {/* Difficulty Badge */}
          {selectedQuestion && (
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                selectedQuestion.difficulty === 'Easy'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : selectedQuestion.difficulty === 'Medium'
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  : 'bg-red-500/10 text-red-400 border-red-500/30'
              }`}
            >
              {selectedQuestion.difficulty}
            </span>
          )}
        </div>

        {/* Runtime Constraints */}
        <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            {selectedQuestion?.time_limit_ms ?? 2000} ms
          </span>
          <span className="flex items-center gap-1">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            {selectedQuestion?.memory_limit_mb ?? 128} MB
          </span>
        </div>
      </div>

      {/* Main Split-Screen Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        
        {/* Left Column: Problem Statement (5 cols on large screens) */}
        <div className="lg:col-span-5 border-r border-slate-800 p-6 overflow-y-auto bg-slate-950/80 flex flex-col">
          {selectedQuestion ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white mb-2">
                  {selectedQuestion.title}
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {selectedQuestion.tags?.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 font-mono"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-line bg-slate-900/40 p-4 rounded-xl border border-slate-800/80 font-sans">
                {selectedQuestion.statement}
              </div>

              {/* Notice */}
              <div className="p-3 bg-indigo-950/30 border border-indigo-900/40 rounded-xl text-xs text-indigo-300 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Tip:</strong> Read input using standard input (<code>stdin</code> / <code>cin</code> / <code>scanf</code>) and print to <code>stdout</code>.
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Select a problem above.</p>
          )}
        </div>

        {/* Right Column: Monaco Code Editor & Results Panel (7 cols) */}
        <div className="lg:col-span-7 flex flex-col overflow-hidden bg-slate-900/50">
          
          {/* Editor Header: Language Switcher & Controls */}
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400 font-semibold">Language:</label>
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-white text-xs font-semibold rounded-lg px-2.5 py-1 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="python">Python (3.8.1)</option>
                <option value="c">C (GCC 9.2)</option>
                <option value="cpp">C++ (G++ 9.2)</option>
              </select>
            </div>

            <button
              onClick={handleResetCode}
              title="Reset code template"
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          {/* Monaco Editor Component */}
          <div className="flex-1 min-h-[300px] border-b border-slate-800">
            <Editor
              height="100%"
              language={language === 'c' || language === 'cpp' ? 'cpp' : 'python'}
              value={code}
              onChange={(value) => setCode(value || '')}
              theme="vs-dark"
              options={{
                fontSize: 13,
                fontFamily: 'Fira Code, Menlo, Monaco, Courier New, monospace',
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                lineNumbers: 'on',
                automaticLayout: true,
                tabSize: 4,
              }}
            />
          </div>

          {/* Action Bar (Run & Submit) */}
          <div className="bg-slate-900/90 border-b border-slate-800 px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
              <Terminal className="w-4 h-4 text-slate-500" />
              <span>Cloud Sandbox: Active</span>
            </div>

            <div className="flex items-center gap-3">
              {/* Run Sample */}
              <button
                onClick={handleRunSample}
                disabled={running || submitting}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5"
              >
                {running ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-indigo-400" />
                )}
                Run Sample
              </button>

              {/* Full Submit */}
              <button
                onClick={handleSubmitSolution}
                disabled={running || submitting}
                className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-md shadow-emerald-600/30 transition-colors flex items-center gap-1.5"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Submit Solution
              </button>
            </div>
          </div>

          {/* Bottom Drawer: Execution Results */}
          <div className="h-48 bg-slate-950 p-4 overflow-y-auto text-xs font-mono flex flex-col justify-between">
            <div>
              {/* Tab navigation */}
              <div className="flex items-center gap-4 border-b border-slate-800 pb-2 mb-3">
                <button
                  onClick={() => setActiveTab('results')}
                  className={`text-xs font-semibold pb-1 transition-colors ${
                    activeTab === 'results' ? 'text-indigo-400 border-b-2 border-indigo-500' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Verdict & Results
                </button>
              </div>

              {/* Global API Error */}
              {apiError && (
                <div className="p-2.5 bg-red-950/40 border border-red-800 text-red-300 rounded-lg flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                  <span>{apiError}</span>
                </div>
              )}

              {/* Sample Run Result */}
              {runResult && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    {runResult.passed ? (
                      <span className="flex items-center gap-1 text-emerald-400 font-bold">
                        <CheckCircle2 className="w-4 h-4" /> Sample Passed ({runResult.status})
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-400 font-bold">
                        <XCircle className="w-4 h-4" /> Sample Failed ({runResult.status})
                      </span>
                    )}
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-400">{runResult.timeMs} ms</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-400">{runResult.memoryKb} KB</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] mt-2">
                    <div className="bg-slate-900 p-2 rounded border border-slate-800">
                      <span className="text-slate-500 block mb-1">Expected Output:</span>
                      <pre className="text-slate-300">{runResult.expectedOutput}</pre>
                    </div>
                    <div className="bg-slate-900 p-2 rounded border border-slate-800">
                      <span className="text-slate-500 block mb-1">Your Output:</span>
                      <pre className={runResult.passed ? 'text-emerald-400' : 'text-red-400'}>
                        {runResult.stdout || '(no output)'}
                      </pre>
                    </div>
                  </div>

                  {runResult.stderr && (
                    <div className="bg-red-950/30 p-2 rounded border border-red-900 text-red-300">
                      <span className="text-red-400 font-bold block mb-1">Compiler / Runtime Logs:</span>
                      <pre className="whitespace-pre-wrap">{runResult.stderr}</pre>
                    </div>
                  )}
                </div>
              )}

              {/* Full Submit Result */}
              {submitResult && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl border bg-slate-900/80">
                    <div className="flex items-center gap-3">
                      {submitResult.verdict === 'Accepted' ? (
                        <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                      ) : (
                        <div className="p-2 bg-red-500/10 text-red-400 rounded-lg">
                          <XCircle className="w-6 h-6" />
                        </div>
                      )}
                      <div>
                        <h4 className={`text-base font-extrabold ${submitResult.verdict === 'Accepted' ? 'text-emerald-400' : 'text-red-400'}`}>
                          {submitResult.verdict}
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          Passed {submitResult.testsPassed} of {submitResult.totalTests} test cases
                        </p>
                      </div>
                    </div>

                    {/* Efficiency Score Badge */}
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Efficiency Score</span>
                      <span className="text-base font-black text-indigo-400 font-mono">
                        {submitResult.efficiencyScore}
                      </span>
                    </div>
                  </div>

                  {/* Test Cases Pill Breakdown */}
                  <div className="flex flex-wrap gap-2">
                    {submitResult.results?.map((res, i) => (
                      <div
                        key={i}
                        className={`px-2.5 py-1 rounded text-[11px] border flex items-center gap-1.5 ${
                          res.passed
                            ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
                            : 'bg-red-950/40 border-red-800 text-red-300'
                        }`}
                      >
                        <span>Test #{i + 1} ({res.type})</span>
                        <span className="font-bold">{res.passed ? '✓' : '✗'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Empty placeholder */}
              {!runResult && !submitResult && !running && !submitting && (
                <p className="text-slate-600 text-center py-4">
                  Click "Run Sample" to test your logic or "Submit Solution" for full judging.
                </p>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
