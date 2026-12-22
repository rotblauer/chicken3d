// A small WebGL2 viewer for STL print files. No libraries.
// Z is up and the front of a model faces -Y, the same as the print files.

import { parseSTL, smoothNormals, bounds, unionBounds, hexToRgb } from './stl.js';

const BED = 256; // Bambu Lab P2S build plate, mm
const FOV = (32 * Math.PI) / 180;

const MODEL_VS = `#version 300 es
in vec3 aPos;
in vec3 aNor;
uniform mat4 uVP;
out vec3 vPos;
out vec3 vNor;
void main() {
  vPos = aPos;
  vNor = aNor;
  gl_Position = uVP * vec4(aPos, 1.0);
}`;

const MODEL_FS = `#version 300 es
precision highp float;
in vec3 vPos;
in vec3 vNor;
uniform vec3 uColor;
uniform vec3 uEye;
uniform float uLayer;   // layer height in mm
uniform float uLines;   // 0 hides the layer lines, 1 shows them
out vec4 outColor;
void main() {
  vec3 n = normalize(vNor);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(uEye - vPos);
  vec3 key = normalize(vec3(-0.45, -0.62, 0.78));
  vec3 fill = normalize(vec3(0.72, 0.30, 0.32));
  vec3 sky = mix(vec3(0.31, 0.28, 0.29), vec3(0.52, 0.52, 0.56), 0.5 + 0.5 * n.z);
  float d1 = max(dot(n, key), 0.0);
  float d2 = max(dot(n, fill), 0.0);
  float spec = pow(max(dot(n, normalize(key + v)), 0.0), 42.0) * 0.14;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.16;
  vec3 col = uColor * (sky + d1 * 0.50 + d2 * 0.16) + spec + rim * vec3(1.0, 0.96, 0.90);

  // Printed look: faint grooves every layer, faded out before they can shimmer.
  float t = vPos.z / uLayer;
  float groove = 0.5 + 0.5 * cos(6.2831853 * t);
  float keep = uLines * clamp(1.0 - fwidth(t) * 2.2, 0.0, 1.0) * (1.0 - abs(n.z) * 0.85);
  col *= 1.0 - keep * 0.11 * groove;

  outColor = vec4(col, 1.0);
}`;

const FLAT_VS = `#version 300 es
in vec3 aPos;
uniform mat4 uVP;
out vec2 vXY;
void main() {
  vXY = aPos.xy;
  gl_Position = uVP * vec4(aPos, 1.0);
}`;

const FLAT_FS = `#version 300 es
precision highp float;
in vec2 vXY;
uniform vec4 uColor;
uniform vec4 uSpot;   // centre x, centre y, radius x, radius y. A zero radius means a plain fill.
out vec4 outColor;
void main() {
  float a = uColor.a;
  if (uSpot.z > 0.0) {
    float d = length((vXY - uSpot.xy) / uSpot.zw);
    a *= 1.0 - smoothstep(0.25, 1.0, d);
  }
  outColor = vec4(uColor.rgb * a, a);
}`;

// ---- tiny column-major matrix helpers ---------------------------------------------------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

function lookAt(eye, target, up) {
  const z = norm(sub(eye, target));
  const x = norm(cross(up, z));
  const y = cross(z, x);
  const m = new Float32Array(16);
  m[0] = x[0]; m[1] = y[0]; m[2] = z[0];
  m[4] = x[1]; m[5] = y[1]; m[6] = z[1];
  m[8] = x[2]; m[9] = y[2]; m[10] = z[2];
  m[12] = -dot(x, eye); m[13] = -dot(y, eye); m[14] = -dot(z, eye);
  m[15] = 1;
  return { m, x, y };
}

function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

function compile(gl, vs, fs) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.bindAttribLocation(prog, 1, 'aNor');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const uniforms = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const { name } = gl.getActiveUniform(prog, i);
    uniforms[name] = gl.getUniformLocation(prog, name);
  }
  return { prog, uniforms };
}

export class StlViewer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{spin?: boolean}} [opts]
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.model = compile(gl, MODEL_VS, MODEL_FS);
    this.flat = compile(gl, FLAT_VS, FLAT_FS);
    this.parts = [];
    this.box = null;
    this.info = null;
    this.showBed = false;
    this.showLines = true;
    this.spin = opts.spin !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.cam = { az: -0.6, el: 0.42, dist: 100, target: [0, 0, 0] };
    this.radius = 50;
    this.frame = 0;
    this.last = 0;
    this.loadId = 0;
    this.quad = gl.createBuffer();
    this.lines = gl.createBuffer();
    this.lineCount = 0;

    this.pointers = new Map();
    this.listen();
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(canvas);
  }

  /** Load and show one or more STL files. Each part: {url, color: '#rrggbb'} */
  async show(parts, opts = {}) {
    const id = ++this.loadId;
    this.home = opts.look || [-0.6, 0.42]; // opening angle: [turn, tilt] in radians
    const loaded = [];
    for (const part of parts) {
      const res = await fetch(part.url);
      if (!res.ok) throw new Error(`Could not load ${part.url} (${res.status})`);
      const pos = parseSTL(await res.arrayBuffer());
      if (id !== this.loadId) return null; // a newer model was asked for
      loaded.push({ pos, nor: smoothNormals(pos), color: hexToRgb(part.color || '#c9b79c') });
      await new Promise((r) => setTimeout(r)); // let the page breathe between parts
      if (id !== this.loadId) return null;
    }

    const gl = this.gl;
    this.clear();
    let box = null;
    let triangles = 0;
    for (const p of loaded) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const bufs = [p.pos, p.nor].map((data, slot) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
        return b;
      });
      gl.bindVertexArray(null);
      this.parts.push({ vao, bufs, count: p.pos.length / 3, color: p.color });
      box = unionBounds(box, bounds(p.pos));
      triangles += p.pos.length / 9;
    }
    this.box = box;
    const size = sub(box.max, box.min);
    this.info = { size, triangles, fitsBed: size[0] <= BED && size[1] <= BED && size[2] <= BED };
    this.buildBed();
    this.reset();
    return this.info;
  }

  clear() {
    const gl = this.gl;
    for (const p of this.parts) {
      gl.deleteVertexArray(p.vao);
      p.bufs.forEach((b) => gl.deleteBuffer(b));
    }
    this.parts = [];
  }

  buildBed() {
    const gl = this.gl;
    const { min, max } = this.box;
    const cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2;
    const z = min[2] - 0.05;
    const h = BED / 2;
    const v = [];
    for (let i = 0; i <= 8; i++) {
      const t = -h + (i * BED) / 8;
      v.push(cx + t, cy - h, z + 0.02, cx + t, cy + h, z + 0.02, cx - h, cy + t, z + 0.02, cx + h, cy + t, z + 0.02);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lines);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    this.lineCount = v.length / 3;
    this.bedCentre = [cx, cy, z];
  }

  setBed(on) {
    this.showBed = on;
    if (on) this.cam.el = Math.max(this.cam.el, 0.12); // the plate would hide the model from below
    this.reset(false);
  }

  setLines(on) {
    this.showLines = on;
    this.draw();
  }

  /** Frame the model (or the whole bed) and face the front. */
  reset(turn = true) {
    if (!this.box) return;
    const { min, max } = this.box;
    const c = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    let r = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
    if (this.showBed) {
      r = Math.max(r, Math.hypot(BED, BED) / 2);
      c[2] = min[2] + Math.min((max[2] - min[2]) / 2, r * 0.25);
    }
    this.radius = r;
    const aspect = this.canvas.clientWidth / Math.max(this.canvas.clientHeight, 1);
    const half = Math.min(FOV, 2 * Math.atan(Math.tan(FOV / 2) * aspect)) / 2;
    this.cam.target = c;
    this.cam.dist = (r / Math.sin(half)) * 1.04;
    if (turn) {
      [this.cam.az, this.cam.el] = this.home || [-0.6, 0.42];
    }
    this.draw();
  }

  listen() {
    const el = this.canvas;
    const stop = () => {
      this.spin = false;
    };

    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey });
      stop();
    });
    const up = (e) => this.pointers.delete(e.pointerId);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (this.pointers.size === 1) {
        if (p.pan) this.pan(dx, dy);
        else this.orbit(-dx * 0.008, dy * 0.008);
      } else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX;
        p.y = e.clientY;
        const after = Math.hypot(a.x - b.x, a.y - b.y);
        if (before > 0 && after > 0) this.zoom(before / after);
        this.pan(dx / 2, dy / 2);
      }
      p.x = e.clientX;
      p.y = e.clientY;
    });

    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        stop();
        this.zoom(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0014)));
      },
      { passive: false },
    );
    el.addEventListener('dblclick', () => this.reset());
    el.addEventListener('keydown', (e) => {
      const step = 0.12;
      const keys = {
        ArrowLeft: () => this.orbit(-step, 0),
        ArrowRight: () => this.orbit(step, 0),
        ArrowUp: () => this.orbit(0, step),
        ArrowDown: () => this.orbit(0, -step),
        '+': () => this.zoom(0.9),
        '=': () => this.zoom(0.9),
        '-': () => this.zoom(1.1),
        0: () => this.reset(),
        Home: () => this.reset(),
      };
      if (keys[e.key]) {
        e.preventDefault();
        stop();
        keys[e.key]();
      }
    });
  }

  orbit(daz, del) {
    this.cam.az += daz;
    this.cam.el = Math.max(this.showBed ? 0.04 : -1.5, Math.min(1.5, this.cam.el + del));
    this.draw();
  }

  zoom(factor) {
    this.cam.dist = Math.max(this.radius * 0.25, Math.min(this.radius * 30, this.cam.dist * factor));
    this.draw();
  }

  pan(dx, dy) {
    const { x, y } = this.view();
    const k = (2 * this.cam.dist * Math.tan(FOV / 2)) / Math.max(this.canvas.clientHeight, 1);
    for (let a = 0; a < 3; a++) this.cam.target[a] += (-dx * x[a] + dy * y[a]) * k;
    this.draw();
  }

  view() {
    const { az, el, dist, target } = this.cam;
    const eye = [
      target[0] + dist * Math.sin(az) * Math.cos(el),
      target[1] - dist * Math.cos(az) * Math.cos(el),
      target[2] + dist * Math.sin(el),
    ];
    return { eye, ...lookAt(eye, target, [0, 0, 1]) };
  }

  draw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      if (this.spin && this.parts.length) {
        const dt = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0;
        this.cam.az += dt * 0.3;
        this.last = now;
        this.render();
        this.draw();
      } else {
        this.last = 0;
        this.render();
      }
    });
  }

  render() {
    const gl = this.gl;
    const cv = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(cv.clientWidth * dpr));
    const h = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!this.parts.length) return;

    const { eye, m } = this.view();
    const near = Math.max(this.cam.dist - this.radius * 3, this.radius * 0.02);
    const far = this.cam.dist + this.radius * 6;
    const vp = multiply(perspective(FOV, w / h, near, far), m);
    gl.enable(gl.DEPTH_TEST);

    // Plate, grid and a soft shadow under the model.
    const flat = this.flat;
    gl.useProgram(flat.prog);
    gl.uniformMatrix4fv(flat.uniforms.uVP, false, vp);
    gl.enableVertexAttribArray(0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const [cx, cy, z] = this.bedCentre;
    const { min, max } = this.box;
    const plate = (half, zz) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      const q = [cx - half, cy - half, zz, cx + half, cy - half, zz, cx - half, cy + half, zz, cx + half, cy + half, zz];
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (this.showBed) {
      gl.uniform4f(flat.uniforms.uSpot, 0, 0, 0, 0);
      gl.uniform4f(flat.uniforms.uColor, 0.2, 0.18, 0.17, 0.94);
      plate(BED / 2, z);
      gl.depthMask(false);
      gl.uniform4f(flat.uniforms.uColor, 1, 0.95, 0.85, 0.16);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lines);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, this.lineCount);
    }
    gl.depthMask(false);
    const rx = (max[0] - min[0]) * 0.5 + this.radius * 0.28;
    const ry = (max[1] - min[1]) * 0.5 + this.radius * 0.28;
    gl.uniform4f(flat.uniforms.uSpot, cx, cy, rx, ry);
    gl.uniform4f(flat.uniforms.uColor, 0.1, 0.07, 0.05, this.showBed ? 0.55 : 0.3);
    plate(Math.max(rx, ry), z + 0.03);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    const mdl = this.model;
    gl.useProgram(mdl.prog);
    gl.uniformMatrix4fv(mdl.uniforms.uVP, false, vp);
    gl.uniform3fv(mdl.uniforms.uEye, eye);
    gl.uniform1f(mdl.uniforms.uLayer, 0.2);
    gl.uniform1f(mdl.uniforms.uLines, this.showLines ? 1 : 0);
    for (const p of this.parts) {
      gl.uniform3fv(mdl.uniforms.uColor, p.color);
      gl.bindVertexArray(p.vao);
      gl.drawArrays(gl.TRIANGLES, 0, p.count);
    }
    gl.bindVertexArray(null);
  }

  dispose() {
    this.loadId++;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.clear();
  }
}
