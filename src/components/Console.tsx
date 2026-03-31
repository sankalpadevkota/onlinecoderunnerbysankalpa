import React, { useRef, useEffect, useCallback } from 'react';
import { Terminal as TerminalIcon, Trash2, AlertCircle, Info, Sparkles, CheckCircle2, Maximize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';
import { Terminal } from 'xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from 'xterm-addon-webgl';
import 'xterm/css/xterm.css';

interface ConsoleProps {
  output: string;
  isLoading: boolean;
  isRuntimeLoading?: boolean;
  mode?: 'local' | 'ai' | 'wasm';
  error?: string;
  onClear: () => void;
  view?: 'terminal' | 'performance' | 'output';
  performance?: {
    fps: number;
    memory: number;
    executionTime: number;
  };
}

const Console: React.FC<ConsoleProps> = ({ 
  output, 
  isLoading, 
  isRuntimeLoading, 
  mode, 
  error, 
  onClear,
  view,
  performance 
}) => {
  const [activeTab, setActiveTab] = React.useState<'terminal' | 'performance'>('terminal');

  // Sync internal activeTab with view prop from parent
  useEffect(() => {
    if (view === 'terminal' || view === 'performance') {
      setActiveTab(view);
    } else if (view === 'output') {
      setActiveTab('terminal'); // Output also uses the terminal view in this case
    }
  }, [view]);
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const webglAddonRef = useRef<WebglAddon | null>(null);
  const mountedRef = useRef<boolean>(true);

  const fitTerminal = useCallback(() => {
    if (!termRef.current || !fitAddonRef.current || !mountedRef.current) return;
    
    const term = termRef.current;
    const el = term.element;
    
    if (!el || !el.isConnected || !el.offsetParent) return;
    if (el.offsetWidth === 0 || el.offsetHeight === 0) return;

    requestAnimationFrame(() => {
      if (!mountedRef.current || !termRef.current || !fitAddonRef.current) return;
      
      const currentTerm = termRef.current;
      const currentEl = currentTerm.element;
      
      if (!currentEl || !currentEl.isConnected || !currentEl.offsetParent) return;

      try {
        // proposeDimensions can throw if the terminal is not fully initialized in the DOM
        const dims = fitAddonRef.current.proposeDimensions();
        if (dims && dims.cols > 0 && dims.rows > 0) {
          fitAddonRef.current.fit();
        }
      } catch (e) {
        // Silently catch dimension errors during rapid layout changes
      }
    });
  }, []);

  const loadWebglRenderer = useCallback((term: Terminal) => {
    const el = term.element;
    if (!el || !el.isConnected || !el.offsetParent) return;

    try {
      const webglAddon = new WebglAddon();
      webglAddon.onContextLoss(() => {
        try {
          webglAddon.dispose();
        } catch {}
        webglAddonRef.current = null;
      });
      term.loadAddon(webglAddon);
      webglAddonRef.current = webglAddon;
    } catch (e) {
      console.warn('[Sankalpa] WebGL renderer not available, falling back to canvas:', e);
      webglAddonRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!containerRef.current || activeTab !== 'terminal') return;

    const term = new Terminal({
      theme: {
        background: '#010409',
        foreground: '#e6edf3',
        cursor: '#58a6ff',
        selectionBackground: '#388bfd4d',
        black: '#484f58',
        red: '#ff7b72',
        green: '#3fb950',
        yellow: '#d29922',
        blue: '#58a6ff',
        magenta: '#bc8cff',
        cyan: '#39c5cf',
        white: '#b1bac4',
      },
      fontFamily: '"Courier New", Courier, monospace',
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: true,
      convertEol: true,
      disableStdin: true,
      screenReaderMode: false,
      allowProposedApi: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    
    term.open(containerRef.current);
    
    // Load WebGL renderer after opening
    loadWebglRenderer(term);
    
    termRef.current = term;
    fitAddonRef.current = fitAddon;

    // Initial fit with small delay to ensure DOM is ready
    const timer = setTimeout(() => {
      fitTerminal();
    }, 50);

    // Write current output
    if (output) term.write(output);
    if (error) term.write(`\x1b[31m${error}\x1b[0m\r\n`);

    return () => {
      mountedRef.current = false;
      try { webglAddonRef.current?.dispose(); } catch {}
      try { fitAddonRef.current?.dispose(); } catch {}
      try { termRef.current?.dispose(); } catch {}
      fitAddonRef.current = null;
      termRef.current = null;
      webglAddonRef.current = null;
      clearTimeout(timer);
    };
  }, [fitTerminal, activeTab, loadWebglRenderer]);

  useEffect(() => {
    const observer = new ResizeObserver(() => fitTerminal());
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [fitTerminal]);

  useEffect(() => {
    if (termRef.current && termRef.current.element && activeTab === 'terminal') {
      try {
        termRef.current.clear();
        if (output) {
          termRef.current.write(output);
        }
        if (error) {
          termRef.current.write(`\x1b[31m${error}\x1b[0m\r\n`);
        }
      } catch (e) {
        console.warn('Terminal write failed:', e);
      }
    }
  }, [output, error, activeTab]);

  const handleTabChange = (newTab: 'terminal' | 'performance') => {
    setActiveTab(newTab);
    if (newTab === 'terminal') {
      setTimeout(() => {
        fitTerminal();
      }, 50);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0d1117] border border-[#30363d] rounded-lg overflow-hidden shadow-2xl">
      {/* Console Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[#30363d]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <button 
              onClick={() => handleTabChange('terminal')}
              className={cn(
                "flex items-center gap-2 px-2 py-1 text-xs font-medium uppercase tracking-wider transition-colors",
                activeTab === 'terminal' ? "text-white border-b-2 border-blue-500" : "text-[#8b949e] hover:text-white"
              )}
            >
              <TerminalIcon size={14} />
              <span>Terminal</span>
            </button>
            <button 
              onClick={() => handleTabChange('performance')}
              className={cn(
                "flex items-center gap-2 px-2 py-1 text-xs font-medium uppercase tracking-wider transition-colors",
                activeTab === 'performance' ? "text-white border-b-2 border-blue-500" : "text-[#8b949e] hover:text-white"
              )}
            >
              <Maximize2 size={14} />
              <span>Performance</span>
            </button>
          </div>
          
          {mode && activeTab === 'terminal' && (
            <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
              mode === 'local' || mode === 'wasm' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
            }`}>
              {mode === 'wasm' ? 'WASM Runtime' : mode === 'local' ? 'Local Runtime' : 'AI Simulation'}
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={() => {
              onClear();
              if (termRef.current && termRef.current.element) {
                termRef.current.clear();
              }
            }}
            className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-all"
            title="Clear console"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Console Body */}
      <div className="flex-1 relative bg-[#010409] overflow-hidden">
        {activeTab === 'terminal' ? (
          <div ref={containerRef} className="absolute inset-0 p-2" />
        ) : (
          <div className="absolute inset-0 p-6 overflow-auto custom-scrollbar">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-4 bg-[#161b22] border border-[#30363d] rounded-lg">
                <div className="text-[10px] text-[#8b949e] uppercase font-bold mb-1">Frame Rate</div>
                <div className="text-2xl font-mono text-blue-400">{performance?.fps || 0} <span className="text-xs text-[#8b949e]">FPS</span></div>
                <div className="mt-2 w-full bg-[#0d1117] h-1 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min((performance?.fps || 0) / 60 * 100, 100)}%` }}
                    className="h-full bg-blue-500"
                  />
                </div>
              </div>
              
              <div className="p-4 bg-[#161b22] border border-[#30363d] rounded-lg">
                <div className="text-[10px] text-[#8b949e] uppercase font-bold mb-1">Memory Usage</div>
                <div className="text-2xl font-mono text-green-400">{performance?.memory || 0} <span className="text-xs text-[#8b949e]">MB</span></div>
                <div className="mt-2 w-full bg-[#0d1117] h-1 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min((performance?.memory || 0) / 512 * 100, 100)}%` }}
                    className="h-full bg-green-500"
                  />
                </div>
              </div>

              <div className="p-4 bg-[#161b22] border border-[#30363d] rounded-lg">
                <div className="text-[10px] text-[#8b949e] uppercase font-bold mb-1">Execution Time</div>
                <div className="text-2xl font-mono text-purple-400">{performance?.executionTime || 0} <span className="text-xs text-[#8b949e]">ms</span></div>
                <div className="mt-2 w-full bg-[#0d1117] h-1 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min((performance?.executionTime || 0) / 1000 * 100, 100)}%` }}
                    className="h-full bg-purple-500"
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 p-4 bg-[#161b22] border border-[#30363d] rounded-lg">
              <div className="text-[10px] text-[#8b949e] uppercase font-bold mb-4">Runtime Information</div>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between border-b border-[#30363d] pb-2">
                  <span className="text-[#8b949e]">Renderer</span>
                  <span className="text-white font-mono">WebGL 2.0 (Hardware Accelerated)</span>
                </div>
                <div className="flex justify-between border-b border-[#30363d] pb-2">
                  <span className="text-[#8b949e]">WASM Toolchain</span>
                  <span className="text-white font-mono">Emscripten 3.1.x</span>
                </div>
                <div className="flex justify-between border-b border-[#30363d] pb-2">
                  <span className="text-[#8b949e]">Browser Engine</span>
                  <span className="text-white font-mono">{navigator.userAgent.split(' ').pop()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8b949e]">Platform</span>
                  <span className="text-white font-mono">{navigator.platform}</span>
                </div>
              </div>
            </div>
          </div>
        )}
        
        <AnimatePresence>
          {isRuntimeLoading && activeTab === 'terminal' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute top-4 right-4 z-10 flex items-center gap-2 text-blue-400 p-2 bg-blue-500/10 backdrop-blur-md rounded border border-blue-500/20"
            >
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                <Sparkles size={14} />
              </motion.div>
              <span className="text-[10px] font-bold uppercase tracking-widest">Initializing Runtime...</span>
            </motion.div>
          )}

          {isLoading && !output && !error && activeTab === 'terminal' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 backdrop-blur-[1px]"
            >
              <div className="flex items-center gap-3 text-[#8b949e]">
                <div className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <motion.div
                      key={i}
                      animate={{ scale: [1, 1.5, 1], opacity: [0.3, 1, 0.3] }}
                      transition={{ repeat: Infinity, duration: 1, delay: i * 0.2 }}
                      className="w-1.5 h-1.5 bg-blue-500 rounded-full"
                    />
                  ))}
                </div>
                <span className="text-xs font-bold uppercase tracking-widest">Executing...</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Console Footer */}
      <div className="px-4 py-1.5 bg-[#0d1117] border-t border-[#30363d] flex items-center justify-between text-[10px] text-[#8b949e] uppercase tracking-wider">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={10} className={isLoading ? "text-yellow-500" : "text-green-500"} />
          <span>{isLoading ? "Running" : "Ready"}</span>
        </div>
        <div className="flex items-center gap-3">
          <span>{output.length} chars</span>
          <span>{output.split('\n').length} lines</span>
        </div>
      </div>
    </div>
  );
};

export default Console;
