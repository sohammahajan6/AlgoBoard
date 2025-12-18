import { useState, useEffect, useRef } from 'react';
import './CodeCompiler.css';

// Language configurations for Piston
const LANGUAGES = [
  { id: 'python', name: 'Python', ext: 'py', example: '# Write your Python code here\nprint("Hello, World!")' },
  { id: 'javascript', name: 'JavaScript', ext: 'js', example: '// Write your JavaScript code here\nconsole.log("Hello, World!");' },
  { id: 'java', name: 'Java', ext: 'java', example: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}' },
  { id: 'c++', name: 'C++', ext: 'cpp', example: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}' },
  { id: 'c', name: 'C', ext: 'c', example: '#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}' },
  { id: 'csharp', name: 'C#', ext: 'cs', example: 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello, World!");\n    }\n}' },
  { id: 'go', name: 'Go', ext: 'go', example: 'package main\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, World!")\n}' },
  { id: 'rust', name: 'Rust', ext: 'rs', example: 'fn main() {\n    println!("Hello, World!");\n}' },
  { id: 'ruby', name: 'Ruby', ext: 'rb', example: '# Write your Ruby code here\nputs "Hello, World!"' },
  { id: 'typescript', name: 'TypeScript', ext: 'ts', example: '// Write your TypeScript code here\nconsole.log("Hello, World!");' },
];

const CodeCompiler = ({ socket, roomId }) => {
  const [code, setCode] = useState(LANGUAGES[0].example);
  const [language, setLanguage] = useState(LANGUAGES[0].id);
  const [input, setInput] = useState('');
  const [output, setOutput] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const textareaRef = useRef(null);

  // Listen for initial room state
  useEffect(() => {
    const handleRoomState = (state) => {
      if (state.compilerCode) setCode(state.compilerCode);
      if (state.compilerLanguage) setLanguage(state.compilerLanguage);
      if (state.compilerInput !== undefined) setInput(state.compilerInput);
      if (state.compilerOutput) setOutput(state.compilerOutput);
    };

    socket.on('room-state', handleRoomState);
    return () => socket.off('room-state', handleRoomState);
  }, [socket]);

  // Listen for code changes from other users
  useEffect(() => {
    const handleCodeChange = (data) => {
      setCode(data.code);
    };

    const handleLanguageChange = (data) => {
      setLanguage(data.languageId);
    };

    const handleInputChange = (data) => {
      setInput(data.input);
    };

    const handleOutputUpdate = (data) => {
      setOutput(data.output);
    };

    socket.on('compiler-code-change', handleCodeChange);
    socket.on('compiler-language-change', handleLanguageChange);
    socket.on('compiler-input-change', handleInputChange);
    socket.on('compiler-output-update', handleOutputUpdate);

    return () => {
      socket.off('compiler-code-change', handleCodeChange);
      socket.off('compiler-language-change', handleLanguageChange);
      socket.off('compiler-input-change', handleInputChange);
      socket.off('compiler-output-update', handleOutputUpdate);
    };
  }, [socket]);

  const handleCodeChange = (e) => {
    const newCode = e.target.value;
    setCode(newCode);
    socket.emit('compiler-code-change', { code: newCode });
  };

  const handleLanguageChange = (e) => {
    const newLanguageId = e.target.value;
    setLanguage(newLanguageId);
    socket.emit('compiler-language-change', { languageId: newLanguageId });

    // Load example code for the selected language
    const selectedLang = LANGUAGES.find(lang => lang.id === newLanguageId);
    if (selectedLang) {
      const exampleCode = selectedLang.example;
      setCode(exampleCode);
      socket.emit('compiler-code-change', { code: exampleCode });
    }
  };

  const handleInputChange = (e) => {
    const newInput = e.target.value;
    setInput(newInput);
    socket.emit('compiler-input-change', { input: newInput });
  };

  const handleExecute = async () => {
    setIsExecuting(true);
    setOutput({ run: { output: 'Executing code...' } });

    try {
      let backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
      // Remove trailing slash if present
      backendUrl = backendUrl.replace(/\/$/, '');
      console.log('Sending request to:', `${backendUrl}/api/execute`);
      
      const response = await fetch(`${backendUrl}/api/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source_code: code,
          language: language,
          stdin: input,
        }),
      });

      console.log('Response status:', response.status);

      // Check if response is ok
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response:', errorText);
        throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorText.substring(0, 200)}`);
      }

      // Check content type before parsing JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        throw new Error(`Expected JSON response but got ${contentType || 'unknown type'}. Response: ${text.substring(0, 200)}`);
      }

      const result = await response.json();
      setOutput(result);
      socket.emit('compiler-output-update', { output: result });
    } catch (error) {
      console.error('Execution error:', error);
      const errorOutput = {
        run: {
          stderr: error.message,
          output: '',
          code: 1
        }
      };
      setOutput(errorOutput);
      socket.emit('compiler-output-update', { output: errorOutput });
    } finally {
      setIsExecuting(false);
    }
  };

  const handleClear = () => {
    const selectedLang = LANGUAGES.find(lang => lang.id === language);
    const exampleCode = selectedLang ? selectedLang.example : '';
    setCode(exampleCode);
    setInput('');
    setOutput(null);
    socket.emit('compiler-code-change', { code: exampleCode });
    socket.emit('compiler-input-change', { input: '' });
    socket.emit('compiler-output-update', { output: null });
  };

  const handleKeyDown = (e) => {
    const start = e.target.selectionStart;
    const end = e.target.selectionEnd;
    const beforeCursor = code.substring(0, start);
    const afterCursor = code.substring(end);
    const currentChar = code[start];

    // Tab key - Insert 4 spaces
    if (e.key === 'Tab') {
      e.preventDefault();
      const newCode = beforeCursor + '    ' + afterCursor;
      setCode(newCode);
      socket.emit('compiler-code-change', { code: newCode });
      setTimeout(() => {
        e.target.selectionStart = e.target.selectionEnd = start + 4;
      }, 0);
      return;
    }

    // Enter key - Smart indentation
    if (e.key === 'Enter') {
      e.preventDefault();
      const lines = beforeCursor.split('\n');
      const currentLine = lines[lines.length - 1];
      const indent = currentLine.match(/^\s*/)[0];

      // Determine extra indent based on language
      let extraIndent = '';
      const trimmedLine = currentLine.trim();

      if (language === 'python') {
        // Python: indent after :
        if (trimmedLine.endsWith(':')) {
          extraIndent = '    ';
        }
      } else if (language === 'java' || language === 'c++' || language === 'c' || language === 'javascript') {
        // C-style languages: indent after {
        if (trimmedLine.endsWith('{')) {
          extraIndent = '    ';
        }
      }

      // Check if we're between brackets {} - add extra newline
      const shouldAddClosingLine = beforeCursor.endsWith('{') && afterCursor.startsWith('}');

      let newCode;
      let cursorPos;

      if (shouldAddClosingLine) {
        newCode = beforeCursor + '\n' + indent + extraIndent + '\n' + indent + afterCursor;
        cursorPos = start + 1 + indent.length + extraIndent.length;
      } else {
        newCode = beforeCursor + '\n' + indent + extraIndent + afterCursor;
        cursorPos = start + 1 + indent.length + extraIndent.length;
      }

      setCode(newCode);
      socket.emit('compiler-code-change', { code: newCode });
      setTimeout(() => {
        e.target.selectionStart = e.target.selectionEnd = cursorPos;
      }, 0);
      return;
    }

    // Auto-close brackets, quotes, parentheses
    const pairs = {
      '(': ')',
      '[': ']',
      '{': '}',
      '"': '"',
      "'": "'"
    };

    if (pairs[e.key]) {
      e.preventDefault();
      const closing = pairs[e.key];

      // For quotes, check if we should skip closing
      if ((e.key === '"' || e.key === "'") && currentChar === e.key) {
        // Move cursor forward if next char is the same quote
        e.target.selectionStart = e.target.selectionEnd = start + 1;
        return;
      }

      const newCode = beforeCursor + e.key + closing + afterCursor;
      setCode(newCode);
      socket.emit('compiler-code-change', { code: newCode });
      setTimeout(() => {
        e.target.selectionStart = e.target.selectionEnd = start + 1;
      }, 0);
      return;
    }

    // Skip closing bracket if typing it when it's already there
    if ((e.key === ')' || e.key === ']' || e.key === '}') && currentChar === e.key) {
      e.preventDefault();
      e.target.selectionStart = e.target.selectionEnd = start + 1;
      return;
    }

    // Backspace - Delete matching pair
    if (e.key === 'Backspace' && start === end) {
      const charBefore = code[start - 1];
      const charAfter = code[start];

      if (pairs[charBefore] === charAfter) {
        e.preventDefault();
        const newCode = code.substring(0, start - 1) + code.substring(start + 1);
        setCode(newCode);
        socket.emit('compiler-code-change', { code: newCode });
        setTimeout(() => {
          e.target.selectionStart = e.target.selectionEnd = start - 1;
        }, 0);
        return;
      }
    }
  };

  const getStatusColor = (code) => {
    if (code === undefined) return '#3b82f6'; // Running
    if (code === 0) return '#10b981'; // Success
    return '#ef4444'; // Error
  };

  const getStatusText = (output) => {
    if (!output) return null;
    if (output.run) {
      if (output.run.code === 0) return 'Success';
      if (output.run.signal) return 'Runtime Error';
      return 'Error';
    }
    if (output.compile && output.compile.code !== 0) return 'Compilation Error';
    return 'Running';
  };

  return (
    <div className="code-compiler">
      <div className="compiler-header">
        <div className="compiler-title">
          <span className="compiler-icon">⚡</span>
          Code Compiler
        </div>
        <div className="compiler-controls">
          <select
            value={language}
            onChange={handleLanguageChange}
            className="language-select"
          >
            {LANGUAGES.map(lang => (
              <option key={lang.id} value={lang.id}>
                {lang.name}
              </option>
            ))}
          </select>
          <button
            onClick={handleExecute}
            disabled={isExecuting}
            className="execute-button"
          >
            {isExecuting ? '⏳ Running...' : '▶ Run'}
          </button>
          <button
            onClick={handleClear}
            className="clear-button"
          >
            🗑 Clear
          </button>
        </div>
      </div>

      <div className="compiler-body">
        <div className="code-section">
          <div className="section-header">Code Editor</div>
          <div className="code-editor-wrapper">
            <div className="line-numbers">
              {code.split('\n').map((_, i) => (
                <div key={i} className="line-number">{i + 1}</div>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              value={code}
              onChange={handleCodeChange}
              onKeyDown={handleKeyDown}
              className="code-textarea"
              spellCheck="false"
              placeholder="Write your code here..."
            />
          </div>
        </div>

        <div className="io-section">
          <div className="input-section">
            <div className="section-header">Input</div>
            <textarea
              value={input}
              onChange={handleInputChange}
              className="input-textarea"
              placeholder="Enter input for your program..."
              spellCheck="false"
            />
          </div>

          <div className="output-section">
            <div className="section-header">
              Output
              {output && getStatusText(output) && (
                <span
                  className="status-badge"
                  style={{ backgroundColor: getStatusColor(output.run?.code) }}
                >
                  {getStatusText(output)}
                </span>
              )}
            </div>
            <div className="output-content">
              {!output && <div className="output-placeholder">Output will appear here...</div>}

              {output && output.run && output.run.output && (
                <div className="output-text success">
                  <strong>Output:</strong>
                  <pre>{output.run.output}</pre>
                </div>
              )}

              {output && output.run && output.run.stderr && (
                <div className="output-text error">
                  <strong>Error:</strong>
                  <pre>{output.run.stderr}</pre>
                </div>
              )}

              {output && output.compile && output.compile.output && (
                <div className="output-text error">
                  <strong>Compilation Error:</strong>
                  <pre>{output.compile.output}</pre>
                </div>
              )}

              {output && output.run && (
                <div className="stats">
                  <div className="stat-item">
                    <span className="stat-label">⏱ Execution Time:</span>
                    <span className="stat-value">{output.run.wall_time || 0}ms</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">💻 CPU Time:</span>
                    <span className="stat-value">{output.run.cpu_time || 0}ms</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">📊 Exit Code:</span>
                    <span className="stat-value">{output.run.code || 0}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CodeCompiler;
