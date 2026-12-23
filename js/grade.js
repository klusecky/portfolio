/* Colour scene: a frame from one of the films comes apart into its pixels, each pixel
   travels to its own place in the RGB cube, the grade pulls the colours apart, and the
   frame goes back together. Plain WebGL2, no library. Loaded only when the scene is near. */
(() => {
  'use strict';
  const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
  const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  const COMMON = `#version 300 es
  precision highp float;
  uniform vec2 uGrid;
  uniform float uForm, uGrade;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // How far a pixel is on its way: a loose left-to-right sweep, ragged at the edge.
  float lift(vec2 cell){
    float d = cell.x / uGrid.x * .62 + hash(cell) * .38;
    return clamp(uForm * 2. - d, 0., 1.);
  }
  vec3 grade(vec3 c){
    float y = dot(c, vec3(.2126, .7152, .0722));
    vec3 flatc = mix(vec3(y), c, .42) * .52 + .24;
    vec3 g = mix(vec3(y), c, 1.14);
    g = clamp(mix(g, g * g * (3. - 2. * g), .22), 0., 1.);
    return mix(flatc, g, uGrade);
  }`;

  const VIEW = `
  uniform vec4 uView;   // scale x, scale y, centre x, centre y
  uniform mat3 uRot, uTilt;
  const float D = 4.6;
  vec4 project(vec3 p){
    float w = D - p.z;
    return vec4(p.xy * uView.xy * D + uView.zw * w, (w - 2.) / 6. * w, w);
  }`;

  const POINTS_VS = COMMON + VIEW + `
  uniform sampler2D uTex;
  uniform float uLod, uCell, uDot;
  out vec3 vCol;
  out float vRound;
  void main(){
    vec2 cell = vec2(gl_VertexID % int(uGrid.x), gl_VertexID / int(uGrid.x));
    vec2 uv = (cell + .5) / uGrid;
    float l = lift(cell);
    vec2 q = abs(uv - .5) * vec2(16. / 9., 1.) - vec2(8. / 9., .5) + .05;
    bool corner = length(max(q, 0.)) > .05;
    if (l <= 0. || corner) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; return; }
    vec3 c = grade(textureLod(uTex, uv, uLod).rgb);
    float e = l * l * l * (l * (l * 6. - 15.) + 10.);
    vec3 home = uTilt * vec3((uv.x - .5) * 16. / 9., .5 - uv.y, 0.);
    vec3 jit = vec3(hash(cell + 7.), hash(cell + 19.), hash(cell + 31.)) - .5;
    vec3 cube = uRot * ((c - .5) * .86 + jit * .012);
    vec3 p = mix(home, cube, e) + jit * sin(3.14159 * e) * vec3(.5, .7, 1.1);
    gl_Position = project(p);
    float near = D / gl_Position.w;
    gl_PointSize = mix(uCell * 1.12, uDot, smoothstep(0., .35, e)) * near;
    vRound = smoothstep(0., .2, e);
    float shade = mix(1., clamp(.62 + (p.z + .75) * .42, .5, 1.12), e);
    vCol = mix(c, c * .93 + .07, e) * shade;
  }`;
  const POINTS_FS = `#version 300 es
  precision highp float;
  in vec3 vCol; in float vRound; out vec4 o;
  void main(){
    vec2 d = gl_PointCoord - .5;
    if (vRound > .5 && dot(d, d) > .25) discard;
    o = vec4(vCol, 1.);
  }`;

  const FRAME_VS = COMMON + VIEW + `
  out vec2 vUv;
  void main(){
    vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    gl_Position = project(uTilt * vec3((vUv.x - .5) * 16. / 9., .5 - vUv.y, 0.));
  }`;
  const FRAME_FS = COMMON + `
  uniform sampler2D uTex;
  in vec2 vUv; out vec4 o;
  void main(){
    if (lift(floor(min(vUv, .9999) * uGrid)) > 0.) discard;
    vec2 q = abs(vUv - .5) * vec2(16. / 9., 1.) - vec2(8. / 9., .5) + .05;
    float sd = length(max(q, 0.)) - .05;
    float a = 1. - smoothstep(-fwidth(sd), 0., sd);
    o = vec4(grade(texture(uTex, vUv).rgb), 1.) * a;
  }`;

  const EDGE_VS = `#version 300 es
  precision highp float;` + VIEW + `
  uniform float uEdge;
  in vec3 aPos; out vec4 vCol;
  void main(){
    vec3 p = uRot * ((aPos - .5) * .86);
    gl_Position = project(p);
    vCol = vec4(mix(vec3(.45), aPos * .8 + .2, .75), uEdge * clamp(.42 + p.z * .4, .1, .8));
  }`;
  const EDGE_FS = `#version 300 es
  precision highp float;
  in vec4 vCol; out vec4 o;
  void main(){ o = vec4(vCol.rgb * vCol.a, vCol.a); }`;

  const mul = (a, b) => {
    const o = new Float32Array(9);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
    return o;
  };
  const rotX = (t) => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, s, 0, -s, c]; };
  const rotY = (t) => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
  // Stands the cube on its black corner, so the greys run straight up the middle.
  const STAND = (() => {
    const s2 = Math.SQRT1_2, s3 = 1 / Math.sqrt(3), s6 = 1 / Math.sqrt(6);
    return [s2, s3, -s6, 0, s3, 2 * s6, -s2, s3, -s6];
  })();

  function program(gl, vs, fs){
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) + [...gl.getAttachedShaders(p)].map((s) => gl.getShaderInfoLog(s)).join(' '));
    }
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  function start(scene, img){
    const stage = scene.querySelector('.grade');
    const canvas = document.createElement('canvas');
    canvas.className = 'grade-gl';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return;

    const points = program(gl, POINTS_VS, POINTS_FS);
    const frame = program(gl, FRAME_VS, FRAME_FS);
    const edge = program(gl, EDGE_VS, EDGE_FS);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const lines = [];
    for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) {
      if (a & (1 << b)) continue;
      [a, a | (1 << b)].forEach((v) => lines.push(v & 1, (v >> 1) & 1, (v >> 2) & 1));
    }
    const none = gl.createVertexArray();
    const edges = gl.createVertexArray();
    gl.bindVertexArray(edges);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(edge.p, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);

    stage.prepend(canvas);
    scene.classList.add('is-live');

    const steps = [...scene.querySelectorAll('.grade-steps li')];
    let W = 0, H = 0, dpr = 1, narrow = false, grid = [320, 180];
    let progress = -1, yaw = 0, spin = 0, pitch = 0, last = 0, running = false, inView = false, step = -1;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let drag = null;

    function resize(){
      W = canvas.clientWidth; H = canvas.clientHeight;
      narrow = W < 981 && !(H <= 500 && W > H);
      dpr = Math.min(window.devicePixelRatio || 1, narrow ? 2 : 1.75);
      const w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      grid = W < 721 ? [224, 126] : [320, 180];
      wake();
    }

    function draw(now){
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const r = scene.getBoundingClientRect();
      const target = clamp01(-r.top / Math.max(1, r.height - H));
      const k = 1 - Math.exp(-dt * 7);
      progress = progress < 0 ? target : progress + (target - progress) * k;
      if (Math.abs(target - progress) < 0.0005) progress = target;

      const form = smooth(0.08, 0.38, progress) - smooth(0.7, 0.95, progress);
      const grade = smooth(0.45, 0.66, progress);
      mouse.x += (mouse.tx - mouse.x) * k;
      mouse.y += (mouse.ty - mouse.y) * k;
      if (!drag) { yaw += (0.16 * form + spin) * dt; spin *= Math.exp(-dt * 2.2); pitch *= Math.exp(-dt * 0.8); }

      const s = progress < 0.12 ? 0 : progress < 0.45 ? 1 : progress < 0.74 ? 2 : 3;
      if (s !== step) { step = s; steps.forEach((li, i) => li.classList.toggle('is-on', i === s)); }

      const fw = narrow ? Math.min(W * 0.9, H * 0.33 * 16 / 9) : Math.min(W * 0.52, H * 0.54 * 16 / 9, 940);
      const fh = fw * 9 / 16;
      const rightEdge = Math.min(W - 40, W / 2 + 600);
      const cx = narrow ? W / 2 : Math.max(rightEdge - fw / 2, W * 0.5);
      const cy = narrow ? H * 0.41 : H * (H <= 500 ? 0.56 : 0.52);
      const view = [fh * 2 / W, fh * 2 / H, cx / W * 2 - 1, 1 - cy / H * 2];
      const rot = mul(mul(rotX(0.24 + pitch + mouse.y * 0.12), rotY(yaw + progress * 2.4 + mouse.x * 0.25)), STAND);
      const tilt = new Float32Array(mul(rotX(mouse.y * 0.07), rotY(mouse.x * 0.11)));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const set = (prog) => {
        gl.useProgram(prog.p);
        const u = prog.u;
        gl.uniform4fv(u.uView, view);
        if (u.uRot) gl.uniformMatrix3fv(u.uRot, false, rot);
        if (u.uTilt) gl.uniformMatrix3fv(u.uTilt, false, tilt);
        if (u.uGrid) gl.uniform2f(u.uGrid, grid[0], grid[1]);
        if (u.uForm) gl.uniform1f(u.uForm, form);
        if (u.uGrade) gl.uniform1f(u.uGrade, grade);
        return u;
      };
      if (form > 0) {
        const u = set(points);
        gl.uniform1f(u.uLod, Math.log2(img.naturalWidth / grid[0]));
        gl.uniform1f(u.uCell, fh / grid[1] * dpr);
        gl.uniform1f(u.uDot, Math.max(1.6, fh * (narrow ? 0.0098 : 0.0072)) * dpr);
        gl.bindVertexArray(none);
        gl.drawArrays(gl.POINTS, 0, grid[0] * grid[1]);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (form < 1) {
        set(frame);
        gl.bindVertexArray(none);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (form > 0.4) {
        gl.depthMask(false);
        const u = set(edge);
        gl.uniform1f(u.uEdge, smooth(0.4, 1, form));
        gl.bindVertexArray(edges);
        gl.drawArrays(gl.LINES, 0, lines.length / 3);
      }

      const still = progress === target && form === 0 && Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) < 0.002;
      if (inView && !still && !document.hidden) requestAnimationFrame(draw); else running = false;
    }
    function wake(){
      if (running || !inView) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(draw);
    }

    new IntersectionObserver(([e]) => { inView = e.isIntersecting; wake(); }, { rootMargin: '80px' }).observe(scene);
    new ResizeObserver(resize).observe(canvas);
    window.addEventListener('scroll', wake, { passive: true });
    document.addEventListener('visibilitychange', wake);

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
      spin = 0;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('is-grabbed');
      wake();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        mouse.tx = e.clientX / W * 2 - 1;
        mouse.ty = e.clientY / H * 2 - 1;
        wake();
      }
      if (!drag || drag.id !== e.pointerId) return;
      const dx = (e.clientX - drag.x) * 0.008;
      yaw += dx;
      pitch = Math.max(-0.7, Math.min(0.7, pitch + (e.clientY - drag.y) * 0.005));
      spin = Math.max(-5, Math.min(5, dx / Math.max(0.008, (e.timeStamp - drag.t) / 1000)));
      drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
    });
    const end = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (e.timeStamp - drag.t > 90) spin = 0;
      drag = null;
      canvas.classList.remove('is-grabbed');
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => { mouse.tx = 0; mouse.ty = 0; wake(); });
    canvas.addEventListener('webglcontextlost', () => { inView = false; scene.classList.remove('is-live'); canvas.remove(); });
    resize();
  }

  const scene = document.getElementById('grade');
  const img = scene && scene.querySelector('.grade-still');
  if (img) img.loading = 'eager';
  if (img) img.decode().then(() => start(scene, img)).catch((e) => console.warn('Colour scene:', e));
})();
