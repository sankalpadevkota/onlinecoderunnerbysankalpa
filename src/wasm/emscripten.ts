/**
 * Emscripten helper for loading and running C/C++ code.
 * This helper manages the toolchain and communication with the WASM worker.
 */

export interface CompileResult {
  wasmBinary?: ArrayBuffer;
  output: string;
  error?: string;
}

export class EmscriptenHelper {
  private worker: Worker | null = null;
  private onStdout: (text: string) => void;
  private onStderr: (text: string) => void;
  private onExit: (code: number) => void;

  constructor(
    onStdout: (text: string) => void,
    onStderr: (text: string) => void,
    onExit: (code: number) => void
  ) {
    this.onStdout = onStdout;
    this.onStderr = onStderr;
    this.onExit = onExit;
  }

  /**
   * Compiles C/C++ code to WASM.
   * In a real implementation, this would use a WASM-based clang or a remote API.
   * For this demonstration, we'll use a remote compiler API.
   */
  async compile(code: string, language: string): Promise<CompileResult> {
    try {
      // For demonstration, we'll use a remote compiler API.
      // In a production app, we'd use a WASM-based clang or a dedicated backend.
      const response = await fetch('https://compiler-api.sankalpa.ai/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language, options: ['-O3', '-s', 'USE_SDL=2'] }),
      });

      if (!response.ok) {
        throw new Error(`Compiler API error: ${response.statusText}`);
      }

      const result = await response.json();
      
      if (result.error) {
        return { output: result.output, error: result.error };
      }

      // Convert base64 WASM to ArrayBuffer
      const binaryString = atob(result.wasmBase64);
      const wasmBinary = new ArrayBuffer(binaryString.length);
      const uint8Array = new Uint8Array(wasmBinary);
      for (let i = 0; i < binaryString.length; i++) {
        uint8Array[i] = binaryString.charCodeAt(i);
      }

      return { wasmBinary, output: result.output };
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : String(err) };
    }
  }

  /**
   * Runs the compiled WASM binary in a Web Worker.
   */
  run(wasmBinary: ArrayBuffer, args: string[] = []) {
    if (this.worker) {
      this.worker.terminate();
    }

    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

    this.worker.onmessage = (e) => {
      const { type, text, output, code } = e.data;

      switch (type) {
        case 'stdout':
          this.onStdout(text);
          break;
        case 'stderr':
          this.onStderr(text);
          break;
        case 'status':
          this.onStdout(`\x1b[34m[STATUS] ${text}\x1b[0m\r\n`);
          break;
        case 'exit':
          this.onExit(code);
          break;
        case 'done':
          this.onStdout(`\x1b[32m[DONE] Execution finished.\x1b[0m\r\n`);
          break;
        case 'error':
          this.onStderr(`\x1b[31m[ERROR] ${text}\x1b[0m\r\n`);
          break;
      }
    };

    this.worker.postMessage({ type: 'run', wasmBinary, args });
  }

  stop() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}
