import React, { useState } from 'react';
import MonacoEditor from '@monaco-editor/react';
import { Copy, Check, FileCode, Settings, Info } from 'lucide-react';

interface CodeEditorProps {
  code: string;
  onChange: (code: string) => void;
  language: string;
  fileName?: string;
}

const CodeEditor: React.FC<CodeEditorProps> = ({ code, onChange, language, fileName }) => {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Map our language IDs to Monaco languages
  const getMonacoLanguage = (lang: string): string => {
    const map: Record<string, string> = {
      'javascript': 'javascript',
      'typescript': 'typescript',
      'python': 'python',
      'c': 'cpp', // Monaco uses cpp for both C and C++
      'cpp': 'cpp',
      'java': 'java',
      'go': 'go',
      'rust': 'rust',
      'ruby': 'ruby',
      'php': 'php',
      'perl': 'perl',
      'lua': 'lua',
      'powershell': 'powershell',
      'bash': 'shell',
      'fsharp': 'fsharp',
      'csharp': 'csharp',
      'swift': 'swift',
      'r': 'r',
      'kotlin': 'kotlin',
      'dart': 'dart',
      'pascal': 'pascal',
      'haskell': 'haskell',
      'nim': 'nim',
    };
    return map[lang] || 'plaintext';
  };

  return (
    <div className="flex flex-col h-full bg-[#0d1117] border border-[#30363d] rounded-lg overflow-hidden shadow-2xl">
      {/* Editor Header / Tabs */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[#30363d]">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#0d1117] border-t-2 border-blue-500 rounded-t-sm text-xs font-medium text-[#e6edf3]">
            <FileCode size={14} className="text-blue-400" />
            <span>{fileName || `main.${language}`}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={copyToClipboard}
            className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-all"
            title="Copy code"
          >
            {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
          </button>
          <button className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-all">
            <Settings size={14} />
          </button>
        </div>
      </div>

      {/* Editor Body */}
      <div className="flex-1 relative overflow-hidden">
        <MonacoEditor
          height="100%"
          language={getMonacoLanguage(language)}
          theme="vs-dark"
          value={code}
          onChange={(value) => onChange(value || '')}
          options={{
            minimap: { enabled: true },
            fontSize: 14,
            fontFamily: '"Courier New", Courier, monospace',
            lineHeight: 1.6,
            padding: { top: 20 },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            wordWrap: 'on',
            backgroundColor: '#0d1117',
          }}
        />
      </div>

      {/* Breadcrumbs / Info Bar */}
      <div className="px-4 py-1.5 bg-[#0d1117] border-t border-[#30363d] flex items-center justify-between text-[10px] text-[#8b949e] uppercase tracking-wider">
        <div className="flex items-center gap-2">
          <span>src</span>
          <span>/</span>
          <span className="text-blue-400 font-medium">{fileName || `main.${language}`}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <Info size={10} />
            <span>UTF-8</span>
          </div>
          <span>Spaces: 2</span>
        </div>
      </div>
    </div>
  );
};

export default CodeEditor;
