const menuBtn = document.getElementById('menu-btn');
const navLinks = document.getElementById('nav-links');

if (menuBtn && navLinks) {

    menuBtn.addEventListener('click', () => {
        const open = navLinks.classList.toggle('open');
        menuBtn.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', open);
    });
}

// close the menu after tapping a link
navLinks.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    menuBtn.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  });
});

/* ===== HERO: liquid cursor effect on the name (H1.svg) ===== */
(function () {
  const hero = document.querySelector('.hero');
  const img  = document.querySelector('.hero-name');
  if (!hero || !img) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const FLOW_SCALE = 0.25;      // wake resolution (higher = smoother, heavier)
  const STRENGTH   = 0.25;      // how much the name bends
  const FADE       = 0.06;      // lower = longer trail
  const BRUSH      = 90;        // cursor influence radius (px)
  const SENSE      = 3;         // cursor speed sensitivity

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-name-gl';
  hero.appendChild(canvas);
  const gl = canvas.getContext('webgl');
  if (!gl) return;

  const srcCanvas  = document.createElement('canvas');   // copy of H1.svg
  const flowCanvas = document.createElement('canvas');   // the cursor wake
  const sctx = srcCanvas.getContext('2d');
  const fctx = flowCanvas.getContext('2d');

  const vert = `attribute vec2 p; varying vec2 vUv;
    void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
  const frag = `precision highp float; varying vec2 vUv;
    uniform sampler2D uText, uFlow;
    void main(){
      vec2 f = (texture2D(uFlow, vUv).rg - 0.5) * ${STRENGTH.toFixed(3)};
      vec4 a = texture2D(uText, vUv - f * 1.00);
      vec4 b = texture2D(uText, vUv - f * 1.05);
      vec4 c = texture2D(uText, vUv - f * 1.10);
      gl_FragColor = vec4(a.r, b.g, c.b, max(a.a, max(b.a, c.a)));
    }`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog); gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const makeTex = (unit) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const textTex = makeTex(0), flowTex = makeTex(1);
  gl.uniform1i(gl.getUniformLocation(prog, 'uText'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'uFlow'), 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const upload = (unit, tex, cv) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  };

  // Put the canvas exactly on top of the <img>, then hide the <img>
  function layout() {
    const w = img.offsetWidth, h = img.offsetHeight;
    if (!w || !h || !img.complete) return false;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    Object.assign(canvas.style, {
      left: img.offsetLeft + 'px', top: img.offsetTop + 'px',
      width: w + 'px', height: h + 'px'
    });
    canvas.width = srcCanvas.width = Math.round(w * dpr);
    canvas.height = srcCanvas.height = Math.round(h * dpr);
    flowCanvas.width = Math.max(1, Math.round(w * FLOW_SCALE));
    flowCanvas.height = Math.max(1, Math.round(h * FLOW_SCALE));
    fctx.fillStyle = 'rgb(128,128,128)'; fctx.fillRect(0, 0, flowCanvas.width, flowCanvas.height);
    gl.viewport(0, 0, canvas.width, canvas.height);
    sctx.clearRect(0, 0, srcCanvas.width, srcCanvas.height);
    sctx.drawImage(img, 0, 0, srcCanvas.width, srcCanvas.height);
    try {
      upload(0, textTex, srcCanvas);
    } catch (e) {            // e.g. opened via file:// -> browser blocks it
      console.warn('Cursor effect disabled (serve the site over http):', e.message);
      canvas.remove(); running = false; return false;
    }
    img.classList.add('gl-on');
    return true;
  }

  // Cursor -> velocity wake
  const m = { x: -1, y: -1, px: -1, py: -1, vx: 0, vy: 0 };
  hero.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    m.x = e.clientX - r.left; m.y = e.clientY - r.top;
    if (m.px < 0) { m.px = m.x; m.py = m.y; }
  });
  hero.addEventListener('pointerleave', () => { m.x = -1; m.px = -1; m.vx = m.vy = 0; });

  function stamp() {
    fctx.fillStyle = `rgba(128,128,128,${FADE})`;
    fctx.fillRect(0, 0, flowCanvas.width, flowCanvas.height);
    if (m.x < 0) return;
    m.vx += ((m.x - m.px) - m.vx) * 0.2;
    m.vy += ((m.y - m.py) - m.vy) * 0.2;
    m.px = m.x; m.py = m.y;
    const R = Math.max(0, Math.min(255, 128 + m.vx * SENSE));
    const G = Math.max(0, Math.min(255, 128 + m.vy * SENSE));
    const x = m.x * FLOW_SCALE, y = m.y * FLOW_SCALE, rad = BRUSH * FLOW_SCALE;
    const g = fctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${R},${G},128,1)`);
    g.addColorStop(1, `rgba(${R},${G},128,0)`);
    fctx.fillStyle = g;
    fctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Only run while the hero is on screen
  let running = false, inView = true, ready = false;
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; kick(); }).observe(hero);

  function kick() { if (ready && inView && !running) { running = true; loop(); } }
  function loop() {
    if (!running || !inView) { running = false; return; }
    stamp();
    upload(1, flowTex, flowCanvas);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(loop);
  }

  function init() { ready = layout(); kick(); }
  if (img.complete) init(); else img.addEventListener('load', init);
  new ResizeObserver(() => { if (img.complete) { ready = layout(); kick(); } }).observe(img);
})();