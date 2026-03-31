import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, Sparkles, X, ChevronRight, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI } from "@google/genai";

interface AiChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentCode: string;
  onApplyCode?: (code: string) => void;
}

const AiChatPanel: React.FC<AiChatPanelProps> = ({ isOpen, onClose, currentCode, onApplyCode }) => {
  const [messages, setMessages] = useState<{ role: 'user' | 'ai', content: string, code?: string }[]>([
    { role: 'ai', content: "Hello! I'm your Sankalpa AI assistant. How can I help you with your C++/OpenGL code today?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMessage = input.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setInput('');
    setIsLoading(true);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          { role: 'user', parts: [{ text: `
            You are a world-class C++/OpenGL expert assistant in the Sankalpa Code Runner IDE.
            Current code in editor:
            \`\`\`cpp
            ${currentCode}
            \`\`\`
            
            User question: ${userMessage}
            
            If the user asks for code changes, provide the full updated code block.
            Format your response clearly. If you provide code, wrap it in \`\`\`cpp ... \`\`\`.
          ` }] }
        ],
        config: {
          systemInstruction: "You are a helpful AI coding assistant specialized in C++, OpenGL, and graphics programming. Be concise and technical.",
        }
      });

      const aiResponse = response.text || "I'm sorry, I couldn't generate a response.";
      
      // Extract code if present
      const codeMatch = aiResponse.match(/```(?:cpp|c|glsl)?\n([\s\S]*?)```/);
      const extractedCode = codeMatch ? codeMatch[1].trim() : undefined;

      setMessages(prev => [...prev, { 
        role: 'ai', 
        content: aiResponse.replace(/```(?:cpp|c|glsl)?\n[\s\S]*?```/g, '').trim() || "Here is the updated code:",
        code: extractedCode
      }]);
    } catch (error) {
      console.error("AI Error:", error);
      setMessages(prev => [...prev, { 
        role: 'ai', 
        content: "Sorry, I encountered an error while processing your request." 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0d1117] border-l border-[#30363d]">
      <div className="flex items-center justify-between px-4 py-3 bg-[#161b22] border-b border-[#30363d]">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-blue-400" />
          <span className="text-xs font-bold uppercase tracking-widest text-white">AI Assistant</span>
        </div>
        <button onClick={onClose} className="text-[#8b949e] hover:text-white transition-colors">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {messages.map((msg, i) => (
          <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[90%] p-3 rounded-lg text-xs ${
              msg.role === 'user' 
                ? 'bg-blue-600 text-white rounded-tr-none shadow-lg' 
                : 'bg-[#21262d] text-[#e6edf3] border border-[#30363d] rounded-tl-none'
            }`}>
              {msg.content}
              
              {msg.code && (
                <div className="mt-3 p-2 bg-[#0d1117] rounded border border-[#30363d] overflow-x-auto">
                  <pre className="text-[10px] font-mono text-blue-300">{msg.code.substring(0, 200)}...</pre>
                  <button 
                    onClick={() => onApplyCode?.(msg.code!)}
                    className="mt-2 w-full flex items-center justify-center gap-2 py-1.5 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 rounded text-[10px] font-bold uppercase tracking-widest transition-all border border-blue-500/30"
                  >
                    <ArrowRight size={12} />
                    Apply to Editor
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-[#21262d] text-[#8b949e] p-3 rounded-lg rounded-tl-none border border-[#30363d] flex items-center gap-2">
              <Loader2 size={14} className="animate-spin" />
              <span className="text-[10px] font-bold uppercase tracking-widest">Thinking...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="p-4 border-t border-[#30363d] bg-[#161b22]">
        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI..."
            disabled={isLoading}
            className="w-full bg-[#0d1117] border border-[#30363d] rounded-md py-2 pl-3 pr-10 text-xs text-white placeholder-[#484f58] focus:outline-none focus:border-blue-500 resize-none min-h-[80px] disabled:opacity-50"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button 
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="absolute bottom-2 right-2 p-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-500 transition-colors disabled:bg-[#30363d] disabled:text-[#484f58]"
          >
            <Send size={14} />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {['Fix error', 'Explain code', 'Optimize'].map((suggestion) => (
            <button 
              key={suggestion}
              onClick={() => setInput(suggestion)}
              disabled={isLoading}
              className="px-2 py-1 bg-[#21262d] border border-[#30363d] rounded text-[10px] text-[#8b949e] hover:text-white hover:border-[#8b949e] transition-all disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AiChatPanel;
