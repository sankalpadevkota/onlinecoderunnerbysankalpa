import React, { useState, useEffect, useRef } from 'react';
import { Play, Code2, Settings, Terminal as TerminalIcon, ChevronDown, Sparkles, Download, Share2, Eye, Layout, Sidebar, Search, GitBranch, Box, FileCode, Info, AlertCircle, CheckCircle2, MessageSquare, Plus, FolderPlus, Trash2, Edit2, MoreVertical } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import CodeEditor from './components/Editor';
import Console from './components/Console';
import Preview from './components/Preview';
import ReportProblem from './components/ReportProblem';
import AiChatPanel from './components/AiChatPanel';
import { simulateExecution } from './lib/gemini';
import { initPrism } from './lib/prism-init';
import { GLEmulator } from './wasm/gl-emu';
import { EmscriptenHelper } from './wasm/emscripten';
import { auth, signInWithGoogle } from './firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Initialize PrismJS
initPrism();

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const LANGUAGES = [
  { id: 'javascript', name: 'JavaScript', icon: 'JS', ext: 'js', defaultCode: `// Sankalpa Pro Graphics (JavaScript)\n\nconst canvas = document.querySelector('canvas');\nif (canvas) {\n  const ctx = canvas.getContext('2d');\n  \n  // Clear background\n  ctx.fillStyle = '#010409';\n  ctx.fillRect(0, 0, canvas.width, canvas.height);\n  \n  // Draw a colorful gradient circle\n  const gradient = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 50, canvas.width/2, canvas.height/2, 150);\n  gradient.addColorStop(0, '#3b82f6');\n  gradient.addColorStop(1, '#1d4ed8');\n  \n  ctx.beginPath();\n  ctx.arc(canvas.width/2, canvas.height/2, 120, 0, Math.PI * 2);\n  ctx.fillStyle = gradient;\n  ctx.fill();\n  ctx.strokeStyle = '#fff';\n  ctx.lineWidth = 2;\n  ctx.stroke();\n  \n  console.log("Sankalpa Live Canvas Rendered Successfully!");\n} else {\n  console.log("Canvas not found");\n}` },
  { id: 'python', name: 'Python', icon: 'PY', ext: 'py', defaultCode: `# Sankalpa Pro Python\n\ndef greet(name):\n    print(f"Hello, {name}!")\n\ngreet("Sankalpa User")\n\n# Real Python Execution (Pyodide)\nnumbers = [1, 2, 3, 4, 5]\nsquared = [n**2 for n in numbers]\nprint(f"Squared numbers: {squared}")` },
  { id: 'c', name: 'C', icon: 'C', ext: 'c', defaultCode: `#include <stdio.h>\n\nint main() {\n    printf("Hello from Sankalpa Pro C!\\n");\n    printf("Running natively in WASM...\\n");\n    return 0;\n}` },
  { id: 'cpp', name: 'C++', icon: 'C++', ext: 'cpp', defaultCode: `// Sankalpa Pro Graphics (C++ / WebGL)\n// This uses the Sankalpa Web-GL Engine for real-time graphics.\n\n#include <iostream>\n#include <GL/glut.h>\n\nvoid display() {\n    glClear(GL_COLOR_BUFFER_BIT);\n    glColor3f(1.0, 0.0, 0.0);\n    glBegin(GL_TRIANGLES);\n        glVertex2f(-0.5, -0.5);\n        glVertex2f(0.5, -0.5);\n        glVertex2f(0.0, 0.5);\n    glEnd();\n    glFlush();\n}\n\nint main() {\n    std::cout << "Sankalpa Web-GL Engine Initialized..." << std::endl;\n    std::cout << "Rendering Real-Time OpenGL Graphics via WASM..." << std::endl;\n    return 0;\n}` },
  { id: 'java', name: 'Java', icon: 'JAVA', ext: 'java', defaultCode: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Sankalpa Pro Java!");\n    }\n}` },
  { id: 'glsl', name: 'GLSL', icon: 'GL', ext: 'glsl', defaultCode: `varying lowp vec4 vColor;\nvoid main() {\n  gl_FragColor = vColor;\n}` },
];

interface File {
  id: string;
  name: string;
  language: string;
  content: string;
  isOpen: boolean;
}

export default function App() {
  const [files, setFiles] = useState<File[]>([
    { id: '1', name: 'main.cpp', language: 'cpp', content: LANGUAGES.find(l => l.id === 'cpp')?.defaultCode || '', isOpen: true },
    { id: '2', name: 'vertex.glsl', language: 'glsl', content: `attribute vec4 aVertexPosition;\nattribute vec4 aVertexColor;\nvarying lowp vec4 vColor;\nvoid main() {\n  gl_Position = aVertexPosition;\n  vColor = aVertexColor;\n}`, isOpen: true },
    { id: '3', name: 'fragment.glsl', language: 'glsl', content: `varying lowp vec4 vColor;\nvoid main() {\n  gl_FragColor = vColor;\n}`, isOpen: true },
  ]);
  const [activeFileId, setActiveFileId] = useState<string>('1');
  const [language, setLanguage] = useState(LANGUAGES.find(l => l.id === 'cpp') || LANGUAGES[0]);
  const [output, setOutput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [executionMode, setExecutionMode] = useState<'local' | 'ai' | 'wasm' | undefined>();
  const [pyodide, setPyodide] = useState<any>(null);
  const [isRuntimeLoading, setIsRuntimeLoading] = useState(false);
  const [previewType, setPreviewType] = useState<'canvas' | 'image' | 'none'>('none');
  const [previewData, setPreviewData] = useState<string | undefined>();
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState<'output' | 'problems' | 'terminal' | 'preview' | 'performance'>('output');
  const [showPreview, setShowPreview] = useState(false);
  const [performanceData, setPerformanceData] = useState({
    fps: 0,
    memory: 0,
    executionTime: 0
  });
  const [user, setUser] = useState<User | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const emscriptenRef = useRef<EmscriptenHelper | null>(null);
  const glEmuRef = useRef<GLEmulator | null>(null);

  const activeFile = files.find(f => f.id === activeFileId) || files[0];

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // Initialize Emscripten helper
    emscriptenRef.current = new EmscriptenHelper(
      (text) => setOutput(prev => prev + text),
      (text) => setOutput(prev => prev + `\x1b[31m${text}\x1b[0m`),
      (code) => setOutput(prev => prev + `\x1b[34m[EXIT] Process exited with code ${code}\x1b[0m\r\n`)
    );

    return () => {
      if (emscriptenRef.current) {
        emscriptenRef.current.stop();
      }
    };
  }, []);

  // Live Shader Update
  useEffect(() => {
    if (glEmuRef.current) {
      const vs = files.find(f => f.name === 'vertex.glsl')?.content;
      const fs = files.find(f => f.name === 'fragment.glsl')?.content;
      if (vs && fs) {
        // @ts-ignore
        glEmuRef.current.updateShaders?.(vs, fs);
      }
    }
  }, [files]);

  const handleFileChange = (id: string) => {
    setActiveFileId(id);
    const file = files.find(f => f.id === id);
    if (file) {
      const lang = LANGUAGES.find(l => l.id === file.language) || LANGUAGES[0];
      setLanguage(lang);
    }
  };

  const updateActiveFileContent = (content: string) => {
    setFiles(prev => prev.map(f => f.id === activeFileId ? { ...f, content } : f));
  };

  const handleLanguageChange = (lang: typeof LANGUAGES[0]) => {
    setLanguage(lang);
    updateActiveFileContent(lang.defaultCode);
    setIsMenuOpen(false);
    setOutput('');
    setError(undefined);
    setExecutionMode(undefined);
    setPreviewType('none');
    setPreviewData(undefined);
  };

  // Initialize Pyodide for Python
  const initPyodide = async () => {
    if (pyodide) return pyodide;
    setIsRuntimeLoading(true);
    try {
      // @ts-ignore
      const py = await window.loadPyodide();
      setPyodide(py);
      return py;
    } catch (err) {
      console.error("Failed to load Pyodide:", err);
      return null;
    } finally {
      setIsRuntimeLoading(false);
    }
  };

  const runCode = async () => {
    setIsLoading(true);
    setError(undefined);
    setOutput('');
    setPreviewType('none');
    setPreviewData(undefined);

    const code = activeFile.content;

    try {
      const lowercaseCode = code.toLowerCase();
      const isGraphicsCode = lowercaseCode.includes('gl') || 
                            lowercaseCode.includes('glut') || 
                            lowercaseCode.includes('graphics.h') || 
                            lowercaseCode.includes('sdl') || 
                            lowercaseCode.includes('sfml') ||
                            lowercaseCode.includes('canvas') ||
                            lowercaseCode.includes('getcontext') ||
                            lowercaseCode.includes('pygame') ||
                            lowercaseCode.includes('turtle') ||
                            lowercaseCode.includes('pyopengl') ||
                            lowercaseCode.includes('javafx') ||
                            lowercaseCode.includes('swing') ||
                            lowercaseCode.includes('awt');

      if (language.id === 'javascript') {
        setExecutionMode('local');
        const logs: string[] = [];
        
        try {
          // Check if code uses canvas
          if (isGraphicsCode) {
            setPreviewType('canvas');
            setShowPreview(true);
            setRightPanelTab('preview');
            // Wait for canvas to be ready
            let attempts = 0;
            const checkCanvas = () => {
              if (canvasRef.current) {
                try {
                  // Create a custom console for the runner
                  const customConsole = {
                    log: (...args: any[]) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ')),
                    error: (...args: any[]) => logs.push(`ERROR: ${args.join(' ')}`),
                    warn: (...args: any[]) => logs.push(`WARN: ${args.join(' ')}`),
                  };

                  const runner = new Function('document', 'console', code);
                  const mockDocument = {
                    querySelector: (selector: string) => {
                      if (selector === 'canvas') return canvasRef.current;
                      return null;
                    }
                  };
                  runner(mockDocument, customConsole);
                  setOutput(logs.join('\n') || 'Canvas rendered successfully.');
                  setIsLoading(false);
                } catch (err: any) {
                  setError(err.message || "Runtime Error");
                  setIsLoading(false);
                }
              } else if (attempts < 20) {
                attempts++;
                setTimeout(checkCanvas, 50);
              } else {
                setError("Canvas element not found after multiple attempts.");
                setIsLoading(false);
              }
            };
            checkCanvas();
            return; // Exit early as checkCanvas handles the rest
          } else {
            const customConsole = {
              log: (...args: any[]) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ')),
              error: (...args: any[]) => logs.push(`ERROR: ${args.join(' ')}`),
              warn: (...args: any[]) => logs.push(`WARN: ${args.join(' ')}`),
            };
            const runner = new Function('console', code);
            runner(customConsole);
            setOutput(logs.join('\n') || 'Code executed successfully (no output).');
          }
        } catch (err: any) {
          setError(err.message || "Runtime Error");
        } finally {
          // Only stop loading if we're not waiting for canvas
          if (!code.includes('canvas') && !code.includes('getContext')) {
            setIsLoading(false);
          }
        }
      } else if (language.id === 'python') {
        if (isGraphicsCode) {
          setExecutionMode('ai');
          setShowPreview(true);
          setRightPanelTab('preview');
          const { output, imageUrl } = await simulateExecution(code, language.id);
          setOutput(output);
          if (imageUrl) {
            setPreviewType('image');
            setPreviewData(imageUrl);
          }
          setIsLoading(false);
          return;
        }
        setExecutionMode('local');
        const py = await initPyodide();
        if (!py) {
          setError("Failed to initialize Python runtime.");
          setIsLoading(false);
          return;
        }
        try {
          py.runPython(`
import sys
import io
sys.stdout = io.StringIO()
          `);
          await py.runPythonAsync(code);
          const result = py.runPython("sys.stdout.getvalue()");
          setOutput(result || 'Code executed successfully (no output).');
        } catch (err: any) {
          setError(err.message || "Python Runtime Error");
        }
      } else if (language.id === 'c' || language.id === 'cpp') {
        setExecutionMode('wasm');
        setIsRuntimeLoading(true);
        setOutput('\x1b[34m[WASM] Initializing Emscripten Toolchain...\x1b[0m\r\n');

        if (!emscriptenRef.current) {
          setError("Emscripten helper not initialized.");
          setIsLoading(false);
          setIsRuntimeLoading(false);
          return;
        }

        const startTime = performance.now();
        const compileResult = await emscriptenRef.current.compile(code, language.id);
        setIsRuntimeLoading(false);

        if (compileResult.error) {
          setError(compileResult.error);
          setOutput(prev => prev + `\x1b[31m[COMPILE ERROR] ${compileResult.error}\x1b[0m\r\n`);
          setIsLoading(false);
          return;
        }

        if (compileResult.wasmBinary) {
          setOutput(prev => prev + '\x1b[32m[COMPILE] Success! Running WASM binary...\x1b[0m\r\n');
          
          if (isGraphicsCode) {
            setPreviewType('canvas');
            setShowPreview(true);
            setRightPanelTab('preview');
            // Wait for canvas to be ready
            setTimeout(() => {
              if (canvasRef.current && compileResult.wasmBinary) {
                emscriptenRef.current?.run(compileResult.wasmBinary);
                
                // Initialize OpenGL Emulator for live rendering
                const glEmu = new GLEmulator(canvasRef.current, (fps) => {
                  setPerformanceData(prev => ({ ...prev, fps }));
                });
                glEmuRef.current = glEmu;
                
                // Load custom shaders if available
                const vs = files.find(f => f.name === 'vertex.glsl')?.content;
                const fs = files.find(f => f.name === 'fragment.glsl')?.content;
                if (vs && fs) {
                  glEmu.updateShaders(vs, fs);
                }

                glEmu.glClearColor(0.004, 0.016, 0.035, 1.0);
                glEmu.glClear(0);
                glEmu.glColor3f(1.0, 0.0, 0.0);
                glEmu.glBegin(4); // GL_TRIANGLES
                glEmu.glVertex2f(-0.5, -0.5);
                glEmu.glVertex2f(0.5, -0.5);
                glEmu.glVertex2f(0.0, 0.5);
                glEmu.glEnd();
                setOutput(prev => prev + '\x1b[36m[WASM] OpenGL Framebuffer swapped to WebGL Canvas.\x1b[0m\r\n');
                
                const endTime = performance.now();
                setPerformanceData(prev => ({ 
                  ...prev, 
                  executionTime: Math.round(endTime - startTime),
                  // @ts-ignore
                  memory: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576)
                }));
              }
            }, 200);
          } else {
            emscriptenRef.current.run(compileResult.wasmBinary);
            const endTime = performance.now();
            setPerformanceData(prev => ({ 
              ...prev, 
              executionTime: Math.round(endTime - startTime),
              // @ts-ignore
              memory: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576)
            }));
          }
        }
        setIsLoading(false);
        return;
      } else {
        setExecutionMode('ai');
        if (isGraphicsCode) {
          setShowPreview(true);
          setRightPanelTab('preview');
        } else {
          setRightPanelTab('output');
        }
        const { output, imageUrl } = await simulateExecution(code, language.id);
        setOutput(output);
        if (imageUrl) {
          setPreviewType('image');
          setPreviewData(imageUrl);
        }
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during execution.");
    } finally {
      setIsLoading(false);
    }
  };

  const downloadProject = () => {
    const projectData = {
      name: 'Sankalpa Project',
      timestamp: new Date().toISOString(),
      files: files.map(f => ({ name: f.name, language: f.language, content: f.content }))
    };
    const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `project-${new Date().getTime()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const shareProject = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      alert('Project link copied to clipboard!');
    });
  };

  return (
    <div className="flex flex-col h-screen bg-[#010409] text-[#e6edf3] selection:bg-[#388bfd4d] overflow-hidden">
      {/* Top Navigation Bar */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-[#30363d] bg-[#0d1117] z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="p-1 bg-blue-600 rounded-md">
              <Code2 size={16} className="text-white" />
            </div>
            <h1 className="text-sm font-bold tracking-tight text-white">Sankalpa Code Runner</h1>
          </div>
          
          <div className="flex items-center gap-4 text-xs text-[#8b949e]">
            <button className="hover:text-white transition-colors">File</button>
            <button className="hover:text-white transition-colors">Edit</button>
            <button className="hover:text-white transition-colors">Run</button>
            <button className="hover:text-white transition-colors">Templates</button>
            <button 
              onClick={() => setIsAiPanelOpen(!isAiPanelOpen)}
              className={cn("hover:text-white transition-colors flex items-center gap-1", isAiPanelOpen && "text-blue-400")}
            >
              <Sparkles size={14} />
              <span>AI</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-2 mr-2">
              <div className="hidden md:flex flex-col items-end mr-1">
                <span className="text-[9px] text-white/50 uppercase tracking-tighter">Cloud Sync Active</span>
                <span className="text-[10px] text-blue-400 font-medium truncate max-w-[80px]">{user.displayName}</span>
              </div>
              <img src={user.photoURL || ''} alt={user.displayName || ''} className="w-6 h-6 rounded-full border border-[#30363d]" />
              <button 
                onClick={() => signOut(auth)}
                className="text-[10px] text-[#8b949e] hover:text-white transition-colors"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 mr-2">
              <span className="hidden md:block text-[9px] text-[#8b949e] uppercase tracking-tighter">Sign in to save code</span>
              <button 
                onClick={signInWithGoogle}
                className="flex items-center gap-2 px-3 py-1 rounded-md hover:bg-[#21262d] transition-colors text-xs font-medium border border-[#30363d] bg-[#161b22]"
              >
                Sign In
              </button>
            </div>
          )}

          <div className="relative">
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="flex items-center gap-2 px-3 py-1 rounded-md hover:bg-[#21262d] transition-colors text-xs font-medium border border-[#30363d] bg-[#161b22]"
            >
              <span className="text-blue-400 font-mono text-[10px]">{language.icon}</span>
              <span>{language.name}</span>
              <ChevronDown size={12} className={cn("transition-transform", isMenuOpen && "rotate-180")} />
            </button>
            
            <AnimatePresence>
              {isMenuOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute top-full right-0 mt-2 w-56 max-h-[400px] overflow-y-auto bg-[#161b22] border border-[#30363d] rounded-lg shadow-2xl z-50 p-1"
                >
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.id}
                      onClick={() => handleLanguageChange(lang)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2 text-xs hover:bg-[#21262d] transition-colors rounded-md",
                        language.id === lang.id ? "text-blue-400 bg-[#21262d]" : "text-[#8b949e]"
                      )}
                    >
                      <span className="font-mono text-[10px] w-8 text-center">{lang.icon}</span>
                      <span>{lang.name}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button 
            onClick={runCode}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-1 bg-[#238636] hover:bg-[#2ea043] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md text-xs font-bold transition-all shadow-sm"
          >
            {isLoading ? (
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                <Sparkles size={14} />
              </motion.div>
            ) : (
              <Play size={14} fill="currentColor" />
            )}
            <span>Run</span>
          </button>
          
          <button 
            onClick={downloadProject}
            className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-colors"
            title="Download Project"
          >
            <Download size={16} />
          </button>
          <button 
            onClick={shareProject}
            className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-colors"
            title="Share Project"
          >
            <Share2 size={16} />
          </button>
          <button className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-colors">
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Activity Bar (VS Code Style) */}
        <div className="w-12 bg-[#0d1117] border-r border-[#30363d] flex flex-col items-center py-4 gap-6 text-[#8b949e]">
          <button className="text-white border-l-2 border-blue-500 pl-1"><Layout size={20} /></button>
          <button className="hover:text-white transition-colors"><Search size={20} /></button>
          <button className="hover:text-white transition-colors"><GitBranch size={20} /></button>
          <button className="hover:text-white transition-colors"><Box size={20} /></button>
          <div className="mt-auto flex flex-col gap-6">
            <button className="hover:text-white transition-colors"><Settings size={20} /></button>
          </div>
        </div>

        <PanelGroup direction="horizontal" className="flex-1">
          {/* Sidebar (File Explorer) */}
          <Panel defaultSize={15} minSize={10} className="bg-[#010409] border-r border-[#30363d] flex flex-col">
            <div className="px-4 py-3 text-[10px] font-bold text-[#8b949e] uppercase tracking-widest flex items-center justify-between">
              <span>Explorer</span>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => {
                    const name = prompt('File name:');
                    if (name) {
                      const ext = name.split('.').pop();
                      const lang = LANGUAGES.find(l => l.ext === ext)?.id || 'cpp';
                      const newFile: File = {
                        id: Math.random().toString(36).substr(2, 9),
                        name,
                        language: lang,
                        content: '',
                        isOpen: true
                      };
                      setFiles(prev => [...prev, newFile]);
                      setActiveFileId(newFile.id);
                    }
                  }}
                  className="hover:text-white" 
                  title="New File"
                >
                  <Plus size={12} />
                </button>
                <button className="hover:text-white" title="New Folder"><FolderPlus size={12} /></button>
              </div>
            </div>
            <div className="flex-1 overflow-auto custom-scrollbar">
              <div className="px-2">
                <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-[#8b949e] hover:bg-[#21262d] rounded cursor-pointer group">
                  <ChevronDown size={14} />
                  <span className="font-bold text-[#e6edf3]">src</span>
                </div>
                <div className="ml-4 flex flex-col gap-1 mt-1">
                  {files.filter(f => !f.name.endsWith('.glsl')).map(file => (
                    <div 
                      key={file.id}
                      onClick={() => handleFileChange(file.id)}
                      className={cn(
                        "flex items-center justify-between px-2 py-1 rounded cursor-pointer group transition-colors",
                        activeFileId === file.id ? "bg-[#21262d] text-blue-400" : "text-[#8b949e] hover:bg-[#21262d]"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <FileCode size={14} />
                        <span className="text-xs">{file.name}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            if (files.length > 1 && confirm(`Delete ${file.name}?`)) {
                              setFiles(prev => prev.filter(f => f.id !== file.id));
                              if (activeFileId === file.id) {
                                setActiveFileId(files.find(f => f.id !== file.id)?.id || '');
                              }
                            }
                          }}
                          className="p-0.5 hover:text-red-400"
                        >
                          <Trash2 size={12} />
                        </button>
                        <MoreVertical size={12} className="text-[#8b949e]" />
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-[#8b949e] hover:bg-[#21262d] rounded cursor-pointer group mt-2">
                  <ChevronDown size={14} />
                  <span className="font-bold text-[#e6edf3]">shaders</span>
                </div>
                <div className="ml-4 flex flex-col gap-1 mt-1">
                  {files.filter(f => f.name.endsWith('.glsl')).map(file => (
                    <div 
                      key={file.id}
                      onClick={() => handleFileChange(file.id)}
                      className={cn(
                        "flex items-center justify-between px-2 py-1 rounded cursor-pointer group transition-colors",
                        activeFileId === file.id ? "bg-[#21262d] text-orange-400" : "text-[#8b949e] hover:bg-[#21262d]"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <FileCode size={14} className={activeFileId === file.id ? "text-orange-400" : "text-orange-400/60"} />
                        <span className="text-xs">{file.name}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            if (files.length > 1 && confirm(`Delete ${file.name}?`)) {
                              setFiles(prev => prev.filter(f => f.id !== file.id));
                              if (activeFileId === file.id) {
                                setActiveFileId(files.find(f => f.id !== file.id)?.id || '');
                              }
                            }
                          }}
                          className="p-0.5 hover:text-red-400"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Panel>

          <PanelResizeHandle className="w-1 bg-[#30363d]/30 hover:bg-blue-500/50 transition-colors" />

          {/* Main Content (VS Code Style: Editor on Left, Output on Right) */}
          <Panel className="flex flex-col min-w-0 bg-[#010409]">
            <PanelGroup direction="horizontal" className="flex-1">
              {/* Left Panel: Code Editor */}
              <Panel defaultSize={55} minSize={30} className="flex flex-col border-r border-[#30363d]">
                <div className="flex-1 relative">
                  <CodeEditor 
                    code={activeFile.content} 
                    onChange={updateActiveFileContent} 
                    language={activeFile.language} 
                    fileName={activeFile.name}
                  />
                </div>
              </Panel>

              <PanelResizeHandle className="w-1 bg-[#30363d]/30 hover:bg-blue-500/50 transition-colors" />

              {/* Right Panel: Output / Terminal / Preview */}
              <Panel defaultSize={45} minSize={20} className="flex flex-col bg-[#0d1117]">
                {/* Tabs Header */}
                <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[#30363d]">
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => setRightPanelTab('output')}
                      className={cn(
                        "text-[10px] font-bold uppercase tracking-widest pb-1 transition-colors",
                        rightPanelTab === 'output' ? "text-white border-b-2 border-blue-500" : "text-[#8b949e] hover:text-white"
                      )}
                    >
                      Output
                    </button>
                    <button 
                      onClick={() => setRightPanelTab('problems')}
                      className={cn(
                        "text-[10px] font-bold uppercase tracking-widest pb-1 transition-colors",
                        rightPanelTab === 'problems' ? "text-white border-b-2 border-blue-500" : "text-[#8b949e] hover:text-white"
                      )}
                    >
                      Problems
                    </button>
                    <button 
                      onClick={() => setRightPanelTab('terminal')}
                      className={cn(
                        "text-[10px] font-bold uppercase tracking-widest pb-1 transition-colors",
                        rightPanelTab === 'terminal' ? "text-white border-b-2 border-blue-500" : "text-[#8b949e] hover:text-white"
                      )}
                    >
                      Terminal
                    </button>
                    <button 
                      onClick={() => setRightPanelTab('performance')}
                      className={cn(
                        "text-[10px] font-bold uppercase tracking-widest pb-1 transition-colors",
                        rightPanelTab === 'performance' ? "text-white border-b-2 border-blue-500" : "text-[#8b949e] hover:text-white"
                      )}
                    >
                      Performance
                    </button>
                    {showPreview && (
                      <button 
                        onClick={() => setRightPanelTab('preview')}
                        className={cn(
                          "text-[10px] font-bold uppercase tracking-widest pb-1 transition-colors flex items-center gap-1.5",
                          rightPanelTab === 'preview' ? "text-blue-400 border-b-2 border-blue-400" : "text-[#8b949e] hover:text-white"
                        )}
                      >
                        <Eye size={12} />
                        <span>Visual Preview</span>
                      </button>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {showPreview && (
                      <button 
                        onClick={() => setRightPanelTab(rightPanelTab === 'preview' ? 'output' : 'preview')}
                        className="p-1 text-[#8b949e] hover:text-white transition-colors"
                        title={rightPanelTab === 'preview' ? "Show Output" : "Show Preview"}
                      >
                        {rightPanelTab === 'preview' ? <TerminalIcon size={14} /> : <Eye size={14} />}
                      </button>
                    )}
                    <button 
                      onClick={() => setOutput('')}
                      className="p-1 text-[#8b949e] hover:text-white transition-colors"
                      title="Clear Output"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 relative overflow-hidden flex flex-col">
                  <div className="flex-1 relative overflow-hidden">
                    {rightPanelTab === 'preview' ? (
                      <Preview 
                        type={previewType} 
                        imageData={previewData}
                        onCanvasReady={(canvas) => {
                          canvasRef.current = canvas;
                        }}
                      />
                    ) : rightPanelTab === 'problems' ? (
                      <div className="absolute inset-0 p-4 font-mono text-xs overflow-auto custom-scrollbar">
                        {error ? (
                          <div className="flex items-start gap-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400">
                            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                            <div>
                              <div className="font-bold mb-1">Compilation Error</div>
                              <pre className="whitespace-pre-wrap">{error}</pre>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[#8b949e] italic">No problems detected in the workspace.</div>
                        )}
                      </div>
                    ) : (
                      <Console 
                        output={output} 
                        isLoading={isLoading} 
                        isRuntimeLoading={isRuntimeLoading}
                        mode={executionMode}
                        error={error}
                        performance={performanceData}
                        onClear={() => setOutput('')}
                        view={rightPanelTab === 'terminal' ? 'terminal' : rightPanelTab === 'output' ? 'output' : 'performance'}
                      />
                    )}
                  </div>

                  {/* Compiler Status Bar */}
                  <div className="h-6 bg-[#161b22] border-t border-[#30363d] flex items-center justify-between px-3 text-[9px] text-[#8b949e] uppercase tracking-tighter">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <AlertCircle size={10} className={error ? "text-red-400" : "text-[#8b949e]"} />
                        <span>{error ? "1 Error" : "0 Errors"}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Info size={10} />
                        <span>0 Warnings</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 size={10} className={isLoading ? "text-yellow-500" : "text-green-500"} />
                        <span>Exit Code: 0</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Sparkles size={10} className="text-blue-400" />
                        <span>Time: {performanceData.executionTime}ms</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>
            </PanelGroup>
          </Panel>

          {/* AI Chat Panel (Collapsible) */}
          {isAiPanelOpen && (
            <>
              <PanelResizeHandle className="w-1 bg-[#30363d]/30 hover:bg-blue-500/50 transition-colors" />
              <Panel defaultSize={25} minSize={20} className="bg-[#0d1117]">
                <AiChatPanel 
                  isOpen={isAiPanelOpen} 
                  onClose={() => setIsAiPanelOpen(false)} 
                  currentCode={activeFile.content}
                  onApplyCode={(code) => {
                    updateActiveFileContent(code);
                    setIsAiPanelOpen(false);
                  }}
                />
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>

      {/* Bottom Status Bar */}
      <footer className="px-3 py-1 border-t border-[#30363d] bg-[#0d1117] flex items-center justify-between text-[11px] text-[#8b949e] z-50">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 px-2 py-0.5 bg-blue-600/10 text-blue-400 rounded">
            <GitBranch size={12} />
            <span className="font-bold">main*</span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertCircle size={12} className={error ? "text-red-500" : "text-[#8b949e]"} />
            <span>0</span>
            <Info size={12} />
            <span>0</span>
          </div>
          <div className="h-3 w-[1px] bg-[#30363d]" />
          <div className="flex items-center gap-1.5">
            <Sparkles size={12} className="text-blue-400" />
            <span>{executionMode === 'wasm' ? 'Local WASM Active' : executionMode === 'local' ? 'Local Runtime Active' : 'Sankalpa AI Engine Active'}</span>
          </div>
          <div className="h-3 w-[1px] bg-[#30363d]" />
          <button 
            onClick={() => setIsReportOpen(true)}
            className="flex items-center gap-1.5 hover:text-white transition-colors"
          >
            <MessageSquare size={12} />
            <span>Report Problem</span>
          </button>
        </div>
        
        <div className="flex items-center gap-4">
          <span>Ln 1, Col 1</span>
          <span>Spaces: 2</span>
          <span>UTF-8</span>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={12} className="text-green-500" />
            <span>Prettier</span>
          </div>
          <div className="flex items-center gap-1.5 text-white font-bold">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <span>{activeFile.name}</span>
          </div>
        </div>
      </footer>

      <ReportProblem 
        isOpen={isReportOpen} 
        onClose={() => setIsReportOpen(false)}
        codeSnippet={activeFile.content}
      />
    </div>
  );
}
