/**
 * Sankalpa GL Emulation Layer
 * Maps basic OpenGL/GLUT calls to WebGL for real-time rendering in the browser.
 */

export class GLEmulator {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null;
  private program: WebGLProgram | null = null;
  private positionBuffer: WebGLBuffer | null = null;
  private colorBuffer: WebGLBuffer | null = null;
  
  private currentVertices: number[] = [];
  private currentColors: number[] = [];
  private drawMode: number = 0;
  private clearColor: [number, number, number, number] = [0, 0, 0, 1];
  private currentColor: [number, number, number] = [1, 1, 1];
  private lastTime: number = 0;
  private frames: number = 0;
  private onFpsUpdate?: (fps: number) => void;

  constructor(canvas: HTMLCanvasElement, onFpsUpdate?: (fps: number) => void) {
    this.canvas = canvas;
    this.onFpsUpdate = onFpsUpdate;
    this.gl = canvas.getContext('webgl');
    this.initShaders();
  }

  private initShaders() {
    if (!this.gl) return;
    const gl = this.gl;

    const vsSource = `
      attribute vec4 aVertexPosition;
      attribute vec4 aVertexColor;
      varying lowp vec4 vColor;
      void main() {
        gl_Position = aVertexPosition;
        vColor = aVertexColor;
      }
    `;

    const fsSource = `
      varying lowp vec4 vColor;
      void main() {
        gl_FragColor = vColor;
      }
    `;

    const vertexShader = this.loadShader(gl.VERTEX_SHADER, vsSource)!;
    const fragmentShader = this.loadShader(gl.FRAGMENT_SHADER, fsSource)!;

    this.program = gl.createProgram()!;
    gl.attachShader(this.program, vertexShader);
    gl.attachShader(this.program, fragmentShader);
    gl.linkProgram(this.program);

    this.positionBuffer = gl.createBuffer();
    this.colorBuffer = gl.createBuffer();
  }

  private loadShader(type: number, source: string) {
    if (!this.gl) return null;
    const shader = this.gl.createShader(type)!;
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    return shader;
  }

  // OpenGL API Emulation
  updateShaders(vsSource: string, fsSource: string) {
    if (!this.gl) return;
    const gl = this.gl;

    const vertexShader = this.loadShader(gl.VERTEX_SHADER, vsSource);
    const fragmentShader = this.loadShader(gl.FRAGMENT_SHADER, fsSource);

    if (!vertexShader || !fragmentShader) return;

    const newProgram = gl.createProgram()!;
    gl.attachShader(newProgram, vertexShader);
    gl.attachShader(newProgram, fragmentShader);
    gl.linkProgram(newProgram);

    if (gl.getProgramParameter(newProgram, gl.LINK_STATUS)) {
      this.program = newProgram;
    } else {
      console.error('Shader linking failed:', gl.getProgramInfoLog(newProgram));
    }
  }

  glClearColor(r: number, g: number, b: number, a: number) {
    this.clearColor = [r, g, b, a];
  }

  glClear(mask: number) {
    if (!this.gl) return;
    this.gl.clearColor(...this.clearColor);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
  }

  glColor3f(r: number, g: number, b: number) {
    this.currentColor = [r, g, b];
  }

  glBegin(mode: number) {
    this.drawMode = mode; // 0x0004 is GL_TRIANGLES
    this.currentVertices = [];
    this.currentColors = [];
  }

  glVertex2f(x: number, y: number) {
    this.currentVertices.push(x, y, 0);
    this.currentColors.push(...this.currentColor, 1.0);
  }

  glEnd() {
    this.render();
  }

  glFlush() {
    // No-op for webgl
  }

  private render() {
    if (!this.gl || !this.program) return;
    const gl = this.gl;

    // FPS Calculation
    const now = performance.now();
    this.frames++;
    if (now - this.lastTime >= 1000) {
      const fps = Math.round((this.frames * 1000) / (now - this.lastTime));
      this.onFpsUpdate?.(fps);
      this.frames = 0;
      this.lastTime = now;
    }

    gl.useProgram(this.program);

    // Positions
    const positionAttrib = gl.getAttribLocation(this.program, 'aVertexPosition');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.currentVertices), gl.STATIC_DRAW);
    gl.vertexAttribPointer(positionAttrib, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(positionAttrib);

    // Colors
    const colorAttrib = gl.getAttribLocation(this.program, 'aVertexColor');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.currentColors), gl.STATIC_DRAW);
    gl.vertexAttribPointer(colorAttrib, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(colorAttrib);

    gl.drawArrays(gl.TRIANGLES, 0, this.currentVertices.length / 3);
  }
}
