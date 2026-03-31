import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Send, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ReportProblemProps {
  isOpen: boolean;
  onClose: () => void;
  codeSnippet?: string;
}

const ReportProblem: React.FC<ReportProblemProps> = ({ isOpen, onClose, codeSnippet }) => {
  const [description, setDescription] = useState('');
  const [includeCode, setIncludeCode] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const systemInfo = {
        os: navigator.platform,
        browser: navigator.userAgent.split(' ').pop(),
        platform: navigator.platform,
        userAgent: navigator.userAgent,
      };

      const response = await fetch('/api/report', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-api-key': import.meta.env.VITE_BACKEND_API_KEY || 'supersecret123'
        },
        body: JSON.stringify({
          description,
          code: includeCode ? codeSnippet : undefined,
          timestamp: new Date().toISOString(),
          system: systemInfo,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to send report');
      }

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        setDescription('');
        onClose();
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="w-full max-w-lg bg-[#0d1117] border border-[#30363d] rounded-xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-[#161b22] border-b border-[#30363d]">
              <div className="flex items-center gap-2">
                <AlertCircle size={18} className="text-blue-400" />
                <h2 className="text-sm font-bold uppercase tracking-widest text-[#e6edf3]">Report a Problem</h2>
              </div>
              <button 
                onClick={onClose}
                className="p-1.5 text-[#8b949e] hover:text-white hover:bg-[#21262d] rounded-md transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              {isSuccess ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center justify-center py-8 text-center"
                >
                  <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle2 size={32} className="text-green-500" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2">Report Sent Successfully</h3>
                  <p className="text-sm text-[#8b949e]">Thank you for your feedback! Our team will look into it.</p>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8b949e] mb-2">
                      Description
                    </label>
                    <textarea
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="What went wrong? Please describe the issue..."
                      className="w-full h-32 px-4 py-3 bg-[#010409] border border-[#30363d] rounded-lg text-sm text-[#e6edf3] focus:outline-none focus:border-blue-500 transition-all placeholder:text-[#484f58] resize-none"
                    />
                  </div>

                  {codeSnippet && (
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="includeCode"
                        checked={includeCode}
                        onChange={(e) => setIncludeCode(e.target.checked)}
                        className="w-4 h-4 rounded border-[#30363d] bg-[#010409] text-blue-500 focus:ring-blue-500"
                      />
                      <label htmlFor="includeCode" className="text-xs text-[#8b949e] cursor-pointer">
                        Include current code snippet in the report
                      </label>
                    </div>
                  )}

                  {error && (
                    <div className="flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">
                      <AlertCircle size={14} />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#8b949e] hover:text-white transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 disabled:cursor-not-allowed text-white text-xs font-bold uppercase tracking-widest rounded-lg transition-all shadow-lg shadow-blue-600/20"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <Send size={14} />
                          <span>Send Report</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ReportProblem;
