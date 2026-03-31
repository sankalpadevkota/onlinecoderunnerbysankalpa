import React, { useEffect, useRef, useState } from 'react';
import { Eye, Image as ImageIcon, Layout, Maximize2, RefreshCw, Sparkles, Terminal, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PreviewProps {
  type: 'canvas' | 'image' | 'none';
  imageData?: string;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

const Preview: React.FC<PreviewProps> = ({ type, imageData, onCanvasReady }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (type === 'canvas' && canvasRef.current && onCanvasReady) {
      // Ensure canvas is ready for the next frame
      requestAnimationFrame(() => {
        if (canvasRef.current) {
          onCanvasReady(canvasRef.current);
        }
      });
    }
  }, [type, onCanvasReady]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  return (
    <>
      <div className="flex flex-col h-full bg-[#0d1117] border border-[#30363d] rounded-lg overflow-hidden shadow-2xl">
        {/* Preview Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[#30363d]">
          <div className="flex items-center gap-2">
            <Eye size={14} className="text-[#8b949e]" />
            <span className="text-xs font-medium text-[#8b949e] uppercase tracking-wider">Visual Preview</span>
            {type !== 'none' && (
              <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
                type === 'canvas' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
              }`}>
                {type === 'canvas' ? 'Live Canvas' : 'AI Render'}
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={handleRefresh}
              className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-all"
              title="Refresh preview"
            >
              <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            </button>
            <button 
              onClick={toggleFullscreen}
              className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-all"
              title="Toggle fullscreen"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        </div>

        {/* Preview Body */}
        <div className="flex-1 relative bg-[#010409] flex items-center justify-center p-4 overflow-hidden">
          <AnimatePresence mode="wait">
            {type === 'canvas' && (
              <motion.div 
                key="canvas"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full h-full flex items-center justify-center"
              >
                <canvas 
                  ref={canvasRef}
                  width={800}
                  height={600}
                  className="max-w-full max-h-full object-contain bg-black rounded shadow-2xl border border-[#30363d]"
                />
                <div className="absolute top-2 left-2 flex items-center gap-2 px-2 py-1 bg-black/50 backdrop-blur-md rounded border border-white/10 text-[10px] text-white/70">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                  <span>REAL-TIME RENDER</span>
                </div>
              </motion.div>
            )}

            {type === 'image' && imageData && (
              <motion.div 
                key="image"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full h-full flex items-center justify-center"
              >
                <img 
                  src={imageData} 
                  alt="Execution Preview" 
                  className="max-w-full max-h-full object-contain rounded shadow-2xl border border-[#30363d]"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-2 left-2 flex items-center gap-2 px-2 py-1 bg-black/50 backdrop-blur-md rounded border border-white/10 text-[10px] text-white/70">
                  <Sparkles size={10} className="text-blue-400" />
                  <span>AI SIMULATION</span>
                </div>
              </motion.div>
            )}

            {type === 'none' && (
              <motion.div 
                key="none"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center gap-4 text-[#484f58]"
              >
                <div className="relative">
                  <Layout size={48} strokeWidth={1} />
                  <motion.div 
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute -top-2 -right-2"
                  >
                    <Sparkles size={16} className="text-blue-500/30" />
                  </motion.div>
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest mb-1">Preview Window</p>
                  <p className="text-[10px] italic max-w-[180px]">
                    Graphics output (Canvas, OpenGL, etc.) will appear here.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Preview Footer */}
        <div className="px-4 py-1.5 bg-[#0d1117] border-t border-[#30363d] flex items-center justify-between text-[10px] text-[#8b949e] uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <Terminal size={10} />
            <span>800x600 px</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
            <span>GPU Accelerated</span>
          </div>
        </div>
      </div>

      {/* Fullscreen Overlay */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black flex flex-col"
          >
            <div className="flex items-center justify-between px-6 py-4 bg-[#0d1117] border-b border-[#30363d]">
              <div className="flex items-center gap-3">
                <Eye size={18} className="text-blue-400" />
                <h2 className="text-sm font-bold uppercase tracking-widest">Fullscreen Preview</h2>
              </div>
              <button 
                onClick={toggleFullscreen}
                className="p-2 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-lg transition-all"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 flex items-center justify-center p-8">
              {type === 'canvas' && canvasRef.current && (
                <canvas 
                  width={canvasRef.current.width}
                  height={canvasRef.current.height}
                  ref={(el) => {
                    if (el) {
                      const ctx = el.getContext('2d');
                      const sourceCtx = canvasRef.current?.getContext('2d');
                      if (ctx && sourceCtx) {
                        ctx.drawImage(canvasRef.current!, 0, 0);
                      }
                    }
                  }}
                  className="max-w-full max-h-full object-contain shadow-2xl border border-[#30363d]"
                />
              )}
              {type === 'image' && imageData && (
                <img 
                  src={imageData} 
                  alt="Fullscreen Preview" 
                  className="max-w-full max-h-full object-contain shadow-2xl border border-[#30363d]"
                  referrerPolicy="no-referrer"
                />
              )}
              {type === 'none' && (
                <div className="text-[#484f58] flex flex-col items-center gap-4">
                  <Layout size={64} strokeWidth={1} />
                  <p className="text-sm font-bold uppercase tracking-widest">No Active Preview</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Preview;
