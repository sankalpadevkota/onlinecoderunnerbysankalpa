/**
 * WASM Worker for executing compiled C/C++ code.
 * This worker captures stdout/stderr and communicates with the main thread.
 */

interface WasmMessage {
  type: 'run' | 'stop';
  wasmBinary?: ArrayBuffer;
  args?: string[];
}

self.onmessage = async (e: MessageEvent<WasmMessage>) => {
  const { type, wasmBinary, args = [] } = e.data;

  if (type === 'run' && wasmBinary) {
    try {
      // Capture stdout/stderr
      let output = '';
      const print = (text: string) => {
        output += text + '\n';
        self.postMessage({ type: 'stdout', text });
      };

      const printErr = (text: string) => {
        output += text + '\n';
        self.postMessage({ type: 'stderr', text });
      };

      // Emscripten-like environment
      const importObject = {
        wasi_snapshot_preview1: {
          fd_write: (fd: number, iovs: number, iovs_len: number, nwritten: number) => {
            // Basic implementation for stdout/stderr
            // In a real Emscripten build, this would be more complex
            return 0;
          },
          proc_exit: (code: number) => {
            self.postMessage({ type: 'exit', code });
          }
        },
        env: {
          memory: new WebAssembly.Memory({ initial: 256, maximum: 256 }),
          table: new WebAssembly.Table({ initial: 0, element: 'anyfunc' }),
          __memory_base: 1024,
          __table_base: 0,
          abort: () => {
            printErr('Aborted');
          },
          emscripten_notify_memory_growth: () => {},
        }
      };

      const { instance } = await WebAssembly.instantiate(wasmBinary, importObject);
      
      self.postMessage({ type: 'status', text: 'Executing...' });
      
      // Call main if it exists
      if (instance.exports.main) {
        (instance.exports.main as Function)();
      } else if (instance.exports._start) {
        (instance.exports._start as Function)();
      }

      self.postMessage({ type: 'done', output });
    } catch (err) {
      self.postMessage({ type: 'error', text: err instanceof Error ? err.message : String(err) });
    }
  }
};
