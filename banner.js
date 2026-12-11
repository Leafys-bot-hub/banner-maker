/* Banner renderer: draws one frame of an animated Discord banner from a settings object.
   Backgrounds, lights, 3D lettering, particles (leaves, snow, embers, stars…), a hero (branch or your logo)
   and borders. Everything is drawn at 2x and scaled down for smooth edges. */
(function (global) {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hex2rgb = h => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const shade = (c, k) => c.map(v => clamp(v * k, 0, 255));
  const hsl2rgb = (h, s, l) => { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255]; };
  const luma = c => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;

  const METALS = {
    gold: ['#fff6c8', '#f0c45c', '#96601c', '#cd9637', '#fad778'],
    silver: ['#ffffff', '#d9e2ea', '#6f7c89', '#b7c3cf', '#eef3f7'],
    emerald: ['#d6ffe4', '#6fdc96', '#145e32', '#3aa864', '#9aeab6'],
    rose: ['#ffe3ea', '#f29bb4', '#8a2d4c', '#d0668a', '#f7b7c8'],
    copper: ['#ffe2cc', '#e39a62', '#7a3d1a', '#b8673a', '#f0b78e'],
    sapphire: ['#e0ecff', '#7fa6f5', '#1f3a8a', '#4a6fd1', '#a9c1fb'],
    amethyst: ['#f1e4ff', '#c59af5', '#4d1f8a', '#8a55d1', '#d7bcfb'],
    ruby: ['#ffe0e0', '#f07070', '#7a1212', '#c43a3a', '#f9a0a0'],
    ice: ['#ffffff', '#cdeeff', '#4a89b8', '#8fc6ea', '#e8f7ff'],
    obsidian: ['#9a9a9a', '#4a4a4a', '#0b0b0b', '#2a2a2a', '#6a6a6a'],
  };
  const PARTICLES = ['none', 'leaves', 'autumn', 'petals', 'snow', 'embers', 'stars', 'sparkles', 'bubbles', 'hearts', 'confetti', 'rain', 'dust', 'bats', 'notes'];
  const TEXTURES = ['none', 'fog', 'stars', 'grid', 'hex', 'rays', 'brush'];

  const DEFAULTS = {
    // text
    text: 'INFORMATION', sub: '', font: 'Anton', fontSize: 72, stretch: 1.28, spacing: 12, slant: 0.1, textX: 0, textY: 0, align: 'center',
    fill: 'metal', metal: 'gold', color1: '#fff6c8', color2: '#96601c', depth: 6, bevel: 2.2, outline: true, outlineColor: '', glow: 0.5, glowColor: '',
    anim: 'sheen', subSize: 22, subColor: '#f1ece0',
    // background
    bgMode: 'scene', bgHue: 135, bgSat: 60, bgLight: 11, bg1: '#0b2a14', bg2: '#163f22', bgAngle: 90, texture: 'fog', textureStrength: 0.6, dabs: true, vignette: 0.55, bokeh: true, dapple: true, bgImage: null, bgImageDim: 0.4,
    // lights
    sun: true, sunSide: 'right', sunStrength: 1, sunColor: '#fff5aa', lightning: false, lightningColor: '#b6ffd8', lightningAmount: 5,
    // particles
    particle: 'leaves', pCount: 14, pSize: 1, pSpeed: 1, pDir: 'fall', pHue: 115, pSat: 60, pMulti: false, pZone: 'left', pOpacity: 0.9, wind: 1,
    // hero
    hero: 'branch', heroSide: 'left', heroImage: null, heroSize: 1, heroRound: true, heroFloat: true, heroGlow: true,
    // frame
    border: 'none', borderColor: '#f0c45c', corners: false,
    // output
    width: 900, height: 120, fps: 25, seconds: 2.4, seed: 5,
  };

  // ================= sprites =================
  const spriteCache = new Map();
  function cached(key, w, h, paint) {
    if (spriteCache.has(key)) return spriteCache.get(key);
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    paint(c.getContext('2d'), c.width, c.height); spriteCache.set(key, c); return c;
  }
  function leafSprite(size, hue, sat, lightShift, R, kind = 'leaf') {
    return cached(`leaf|${kind}|${size}|${hue}|${sat}|${lightShift}|${R}`, size * R * 2.2, size * R * 1.1, (g, w, h) => {
      const L = size * R, Wd = L * (kind === 'autumn' ? 0.5 : 0.44);
      g.translate(L * 0.1, h / 2);
      const path = new Path2D();
      path.moveTo(0, 0);
      if (kind === 'autumn') { // maple-ish: lobed outline
        path.lineTo(L * 0.35, -Wd * 0.5); path.lineTo(L * 0.5, -Wd * 1.0); path.lineTo(L * 0.9, -Wd * 0.55); path.lineTo(L * 1.4, -Wd * 0.7); path.lineTo(L * 1.3, -Wd * 0.2); path.lineTo(L * 1.95, 0);
        path.lineTo(L * 1.3, Wd * 0.2); path.lineTo(L * 1.4, Wd * 0.7); path.lineTo(L * 0.9, Wd * 0.55); path.lineTo(L * 0.5, Wd * 1.0); path.lineTo(L * 0.35, Wd * 0.5); path.closePath();
      } else {
        path.bezierCurveTo(L * 0.25, -Wd, L * 0.7, -Wd * 0.85, L * 1.95, 0);
        path.bezierCurveTo(L * 0.7, Wd * 0.85, L * 0.25, Wd, 0, 0);
      }
      const dark = hsl2rgb(hue, sat, 20 + lightShift), light = hsl2rgb(hue - 8, sat + 10, 52 + lightShift);
      const grad = g.createLinearGradient(0, Wd * 0.6, L * 1.9, -Wd * 0.6);
      grad.addColorStop(0, rgb(dark)); grad.addColorStop(0.55, rgb(mix(dark, light, 0.6))); grad.addColorStop(1, rgb(light));
      g.fillStyle = grad; g.fill(path);
      g.save(); g.clip(path);
      const top = g.createLinearGradient(0, -Wd, 0, Wd);
      top.addColorStop(0, 'rgba(255,255,230,0.28)'); top.addColorStop(0.5, 'rgba(255,255,230,0)'); top.addColorStop(1, 'rgba(0,0,0,0.25)');
      g.fillStyle = top; g.fillRect(-L, -L, L * 4, L * 2);
      g.strokeStyle = rgb(shade(dark, 0.75), 0.75); g.lineWidth = Math.max(1, L * 0.035); g.lineCap = 'round';
      g.beginPath(); g.moveTo(L * 0.05, 0); g.lineTo(L * 1.85, 0); g.stroke();
      g.lineWidth = Math.max(0.6, L * 0.02);
      for (let i = 1; i <= 6; i++) {
        const x = L * 0.18 * i, len = Wd * (1 - i * 0.11);
        g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + L * 0.12, -len * 0.6, x + L * 0.3, -len * 0.95); g.stroke();
        g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + L * 0.12, len * 0.6, x + L * 0.3, len * 0.95); g.stroke();
      }
      g.restore();
      g.strokeStyle = rgb(light, 0.35); g.lineWidth = Math.max(0.8, L * 0.025); g.stroke(path);
    });
  }
  function petalSprite(size, hue, sat, R) {
    return cached(`petal|${size}|${hue}|${sat}|${R}`, size * R * 2, size * R * 2, (g, w, h) => {
      const L = size * R; g.translate(w / 2, h / 2);
      const a = hsl2rgb(hue, sat, 88), b = hsl2rgb(hue, sat, 70);
      const gr = g.createRadialGradient(0, L * 0.3, 0, 0, 0, L); gr.addColorStop(0, rgb(b)); gr.addColorStop(1, rgb(a));
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, L * 0.8); g.bezierCurveTo(-L, L * 0.2, -L * 0.6, -L, 0, -L * 0.75); g.bezierCurveTo(L * 0.6, -L, L, L * 0.2, 0, L * 0.8); g.fill();
      g.strokeStyle = rgb(hsl2rgb(hue, sat, 60), 0.5); g.lineWidth = R * 0.6; g.stroke();
    });
  }
  function simpleSprite(kind, size, col, R) {
    return cached(`${kind}|${size}|${col.join()}|${R}`, size * R * 2.4, size * R * 2.4, (g, w, h) => {
      const r = size * R; g.translate(w / 2, h / 2); g.lineCap = 'round'; g.lineJoin = 'round';
      if (kind === 'snow') {
        g.strokeStyle = rgb(col, 0.95); g.lineWidth = Math.max(1, r * 0.14);
        for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.3, -r * 0.8); g.moveTo(0, -r * 0.55); g.lineTo(r * 0.3, -r * 0.8); g.stroke(); g.restore(); }
        g.fillStyle = rgb(col, 0.9); g.beginPath(); g.arc(0, 0, r * 0.18, 0, TAU); g.fill();
      } else if (kind === 'ember' || kind === 'dust' || kind === 'bubble' || kind === 'sparkle') {
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
        if (kind === 'bubble') { gr.addColorStop(0, rgb(col, 0.05)); gr.addColorStop(0.8, rgb(col, 0.1)); gr.addColorStop(1, rgb(col, 0.6)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.22, r * 0.14, -0.6, 0, TAU); g.fill(); }
        else if (kind === 'sparkle') { g.strokeStyle = rgb(col, 1); g.lineWidth = Math.max(1, r * 0.18); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); g.lineWidth = Math.max(0.6, r * 0.08); g.beginPath(); g.moveTo(-r * 0.6, -r * 0.6); g.lineTo(r * 0.6, r * 0.6); g.moveTo(r * 0.6, -r * 0.6); g.lineTo(-r * 0.6, r * 0.6); g.stroke(); gr.addColorStop(0, rgb(col, 0.9)); gr.addColorStop(1, rgb(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
        else { gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.25, rgb(col, 0.9)); gr.addColorStop(1, rgb(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
      } else if (kind === 'star') {
        g.fillStyle = rgb(col, 1); g.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fill();
        g.shadowColor = rgb(col, 0.9); g.shadowBlur = r; g.fill();
      } else if (kind === 'heart') {
        g.fillStyle = rgb(col, 1); g.beginPath(); g.moveTo(0, r * 0.9);
        g.bezierCurveTo(-r * 1.3, r * 0.1, -r * 0.8, -r * 0.9, 0, -r * 0.35); g.bezierCurveTo(r * 0.8, -r * 0.9, r * 1.3, r * 0.1, 0, r * 0.9); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(-r * 0.4, -r * 0.35, r * 0.22, r * 0.14, -0.7, 0, TAU); g.fill();
      } else if (kind === 'confetti') {
        g.fillStyle = rgb(col, 1); g.fillRect(-r * 0.7, -r * 0.4, r * 1.4, r * 0.8);
        g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(-r * 0.7, -r * 0.4, r * 1.4, r * 0.3);
      } else if (kind === 'rain') {
        const gr = g.createLinearGradient(0, -r, 0, r); gr.addColorStop(0, rgb(col, 0)); gr.addColorStop(1, rgb(col, 0.8));
        g.strokeStyle = gr; g.lineWidth = Math.max(1, r * 0.12); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();
      } else if (kind === 'bat') {
        g.fillStyle = rgb(col, 1); g.beginPath(); g.moveTo(0, 0);
        g.bezierCurveTo(-r * 0.3, -r * 0.5, -r * 0.8, -r * 0.5, -r, -r * 0.1); g.bezierCurveTo(-r * 0.75, 0, -r * 0.6, r * 0.1, -r * 0.5, r * 0.3); g.bezierCurveTo(-r * 0.3, r * 0.1, -r * 0.15, r * 0.15, 0, r * 0.45);
        g.bezierCurveTo(r * 0.15, r * 0.15, r * 0.3, r * 0.1, r * 0.5, r * 0.3); g.bezierCurveTo(r * 0.6, r * 0.1, r * 0.75, 0, r, -r * 0.1); g.bezierCurveTo(r * 0.8, -r * 0.5, r * 0.3, -r * 0.5, 0, 0); g.fill();
      } else if (kind === 'note') {
        g.fillStyle = rgb(col, 1); g.strokeStyle = rgb(col, 1); g.lineWidth = Math.max(1, r * 0.16);
        g.beginPath(); g.ellipse(-r * 0.35, r * 0.6, r * 0.42, r * 0.3, -0.4, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(r * 0.05, r * 0.55); g.lineTo(r * 0.05, -r); g.quadraticCurveTo(r * 0.5, -r * 0.9, r * 0.75, -r * 0.4); g.stroke();
      }
    });
  }

  // A soft radial blob, drawn once and reused: far cheaper than a fresh gradient every frame
  function blobSprite(col) {
    return cached(`blob|${col.map(v => v | 0).join()}`, 128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, rgb(col, 1)); gr.addColorStop(1, rgb(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }
  function bezier(p0, p1, p2, p3, n = 40) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
    return pts;
  }

  // ================= the banner =================
  class Banner {
    constructor(settings, { scale = 2 } = {}) { this.scale = scale; this.set(settings); }
    set(s) {
      this.s = Object.assign({}, DEFAULTS, s);
      this.R = this.scale; this.W = this.s.width * this.R; this.H = this.s.height * this.R;
      this.sheenCanvas = null; this.sunLayer = null;
      this.off = document.createElement('canvas'); this.off.width = this.W; this.off.height = this.H;
      this.ctx = this.off.getContext('2d');
      this.buildScene(); this.textLayer = null;
    }
    baseColor() { const s = this.s; return s.bgMode === 'scene' ? hsl2rgb(s.bgHue, s.bgSat, s.bgLight) : hex2rgb(s.bg1); }

    buildScene() {
      const { W, H, R, s } = this; const rnd = rng(s.seed * 7919 + 1); this.rnd = rnd;
      const bg = document.createElement('canvas'); bg.width = W; bg.height = H; const g = bg.getContext('2d');
      let base, deep, pool;
      if (s.bgMode === 'scene') { base = hsl2rgb(s.bgHue, s.bgSat, s.bgLight); deep = hsl2rgb(s.bgHue + 5, s.bgSat, Math.max(2, s.bgLight * 0.35)); pool = hsl2rgb(s.bgHue - 8, s.bgSat, s.bgLight * 2.2); g.fillStyle = rgb(base); g.fillRect(0, 0, W, H); }
      else {
        const c1 = hex2rgb(s.bg1), c2 = hex2rgb(s.bg2); base = mix(c1, c2, 0.5); deep = shade(base, 0.4); pool = mix(base, [255, 255, 255], 0.25);
        let gr;
        if (s.bgMode === 'radial') { gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.6); }
        else { const a = (s.bgAngle || 0) * Math.PI / 180, cx = W / 2, cy = H / 2, L = Math.abs(Math.cos(a)) * W / 2 + Math.abs(Math.sin(a)) * H / 2; gr = g.createLinearGradient(cx - Math.cos(a) * L, cy - Math.sin(a) * L, cx + Math.cos(a) * L, cy + Math.sin(a) * L); }
        gr.addColorStop(0, rgb(c1)); gr.addColorStop(1, rgb(c2)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }
      if (s.bgImage) { // user picture, cover-fit, dimmed
        const im = s.bgImage, sc = Math.max(W / im.width, H / im.height);
        g.drawImage(im, (W - im.width * sc) / 2, (H - im.height * sc) / 2, im.width * sc, im.height * sc);
        g.fillStyle = `rgba(0,0,0,${s.bgImageDim})`; g.fillRect(0, 0, W, H);
      }
      if (s.dabs) for (let i = 0; i < 26; i++) {
        const x = rnd() * W, y = rnd() * H, r = (40 + rnd() * 110) * R, c = rnd() < 0.5 ? deep : pool;
        const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgb(c, 0.45)); gr.addColorStop(1, rgb(c, 0));
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      if (s.bgMode === 'scene') { const px = W * 0.5, pr = g.createRadialGradient(px, H / 2, 0, px, H / 2, W * 0.36); pr.addColorStop(0, rgb(pool, 0.55)); pr.addColorStop(1, rgb(pool, 0)); g.fillStyle = pr; g.fillRect(0, 0, W, H); }
      // textures
      const k = s.textureStrength, bright = luma(base) > 0.5, ink = bright ? [0, 0, 0] : [255, 255, 255];
      if (s.texture === 'stars') for (let i = 0; i < 160; i++) { const x = rnd() * W, y = rnd() * H, r = (0.4 + rnd() * 1.4) * R; g.fillStyle = rgb(ink, (0.2 + rnd() * 0.7) * k); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      if (s.texture === 'grid') { g.strokeStyle = rgb(ink, 0.07 * k); g.lineWidth = R; const st = 30 * R; for (let x = (W / 2) % st; x < W; x += st) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = (H / 2) % st; y < H; y += st) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
      if (s.texture === 'hex') { g.strokeStyle = rgb(ink, 0.08 * k); g.lineWidth = R; const r = 18 * R, h = Math.sqrt(3) * r; for (let row = -1; row < H / h + 1; row++) for (let col = -1; col < W / (1.5 * r) + 1; col++) { const cx = col * 1.5 * r, cy = row * h + (col % 2 ? h / 2 : 0); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(cx + r * Math.cos(i * TAU / 6), cy + r * Math.sin(i * TAU / 6)); g.closePath(); g.stroke(); } }
      if (s.texture === 'rays') { g.save(); g.translate(W / 2, H * 1.6); for (let i = 0; i < 18; i++) { g.rotate(TAU / 36); g.fillStyle = rgb(ink, (i % 2 ? 0.05 : 0.0) * k); g.beginPath(); g.moveTo(0, 0); g.lineTo(-W * 0.12, -W * 2); g.lineTo(W * 0.12, -W * 2); g.fill(); } g.restore(); }
      if (s.texture === 'brush') for (let i = 0; i < 220; i++) { const y = rnd() * H, x = rnd() * W, L = (30 + rnd() * 160) * R; g.strokeStyle = rgb(rnd() < 0.5 ? ink : deep, 0.05 * k); g.lineWidth = (0.5 + rnd() * 1.5) * R; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + (rnd() - 0.5) * 4 * R); g.stroke(); }
      if (s.bokeh) for (let i = 0; i < 30; i++) { const x = rnd() * W, y = rnd() * H, r = (3 + rnd() * 6) * R, a = 0.06 + rnd() * 0.16, c = mix(pool, [255, 255, 255], 0.3); g.fillStyle = rgb(c, a); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = rgb(c, a * 1.3); g.lineWidth = R; g.stroke(); }
      this.bg = bg; this.fogTint = mix(pool, [255, 255, 255], 0.2);
      const vg = document.createElement('canvas'); vg.width = W; vg.height = H; const v = vg.getContext('2d');
      const vr = v.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62); vr.addColorStop(0, 'rgba(0,0,0,0)'); vr.addColorStop(1, `rgba(0,0,0,${s.vignette})`);
      v.fillStyle = vr; v.fillRect(0, 0, W, H); this.vig = vg;
      this.fogs = Array.from({ length: 10 }, () => ({ x: rnd(), y: rnd(), r: (90 + rnd() * 160) * R, sp: 0.4 + rnd() * 0.8, ph: rnd() * TAU, a: 0.05 + rnd() * 0.08 }));
      this.dapples = Array.from({ length: 14 }, () => ({ x: rnd(), y: rnd(), r: (60 + rnd() * 120) * R, sp: 0.5 + rnd(), ph: rnd() * TAU, a: 0.05 + rnd() * 0.09 }));
      // lightning bolts
      this.bolts = [];
      if (s.lightning) for (let i = 0; i < s.lightningAmount; i++) {
        const x0 = 120 * R + rnd() * (W - 160 * R), y0 = rnd() < 0.5 ? -10 * R : H + 10 * R, x1 = x0 + (rnd() - 0.5) * 240 * R, y1 = H - y0 + (rnd() - 0.5) * 60 * R;
        const segs = []; const split = (ax, ay, bx, by, d) => { if (!d) return segs.push([ax, ay, bx, by]); const mx = (ax + bx) / 2 + (rnd() - 0.5) * Math.hypot(bx - ax, by - ay) * 0.5, my = (ay + by) / 2 + (rnd() - 0.5) * Math.hypot(bx - ax, by - ay) * 0.5; split(ax, ay, mx, my, d - 1); split(mx, my, bx, by, d - 1); if (d >= 2 && rnd() < 0.5) { const an = Math.atan2(by - ay, bx - ax) + (rnd() - 0.5) * 1.8, L = Math.hypot(bx - ax, by - ay) * (0.3 + rnd() * 0.3); split(mx, my, mx + Math.cos(an) * L, my + Math.sin(an) * L, d - 2); } };
        split(x0, y0, x1, y1, 4); this.bolts.push({ segs, on: rnd(), width: 0.08 + rnd() * 0.12 });
      }
      // particles
      this.parts = this.makeParticles(rnd);
      // hero branch leaves
      this.branchLeaves = Array.from({ length: 9 }, (_, i) => ({ t: 0.12 + i * 0.1, side: i % 2 ? 1 : -1, size: 15 + Math.floor(rnd() * 7), tint: rnd() * 30 - 10, tilt: (rnd() - 0.5) * 0.5, ph: rnd() * TAU }));
      this.branch2Leaves = Array.from({ length: 4 }, (_, i) => ({ t: 0.3 + i * 0.17, side: i % 2 ? -1 : 1, size: 11 + Math.floor(rnd() * 5), tint: rnd() * 20 - 15, tilt: (rnd() - 0.5) * 0.3, ph: rnd() * TAU }));
      const leafKind = s.particle === 'autumn' ? 'autumn' : 'leaf';
      for (const L of [...this.branchLeaves, ...this.branch2Leaves]) L.spr = leafSprite(L.size, s.pHue + L.tint, s.pSat, 0, R, leafKind);
    }

    makeParticles(rnd) {
      const { W, H, R, s } = this; const list = [];
      if (s.particle === 'none' || !s.pCount) return list;
      const zoneX = () => s.pZone === 'left' ? (20 + rnd() * 220) * R : s.pZone === 'right' ? W - (20 + rnd() * 220) * R : s.pZone === 'sides' ? (rnd() < 0.5 ? (20 + rnd() * 220) * R : W - (20 + rnd() * 220) * R) : rnd() * W;
      const multiHue = () => s.pMulti ? rnd() * 360 : s.pHue + (rnd() - 0.5) * 24;
      for (let i = 0; i < s.pCount; i++) {
        const hue = multiHue(), p = { x: zoneX(), y: rnd() * (H + 60 * R) - 30 * R, ph: rnd() * TAU, rot0: rnd() * TAU, spin: (rnd() - 0.5) * 1.6, sway: (4 + rnd() * 10) * R, depth: 0.6 + rnd() * 0.6 };
        const sz = s.pSize * p.depth, col = (l, sat = s.pSat) => hsl2rgb(hue, sat, l);
        switch (s.particle) {
          case 'leaves': p.spr = leafSprite(Math.round(9 + rnd() * 6), hue, s.pSat, rnd() * 10 - 5, R); p.base = 12; break;
          case 'autumn': p.spr = leafSprite(Math.round(9 + rnd() * 6), hue, s.pSat, rnd() * 10 - 5, R, 'autumn'); p.base = 12; break;
          case 'petals': p.spr = petalSprite(5 + rnd() * 4, hue, s.pSat, R); p.base = 9; break;
          case 'snow': p.spr = simpleSprite('snow', 3 + rnd() * 5, [255, 255, 255], R); p.base = 8; p.spin *= 0.4; break;
          case 'embers': p.spr = simpleSprite('ember', 2 + rnd() * 3, col(55, 95), R); p.base = 10; p.glow = true; break;
          case 'dust': p.spr = simpleSprite('dust', 1.5 + rnd() * 2, col(80, 40), R); p.base = 4; break;
          case 'stars': p.spr = simpleSprite('star', 3 + rnd() * 4, col(85, 70), R); p.base = 6; p.twinkle = true; break;
          case 'sparkles': p.spr = simpleSprite('sparkle', 3 + rnd() * 4, col(92, 80), R); p.base = 5; p.twinkle = true; break;
          case 'bubbles': p.spr = simpleSprite('bubble', 3 + rnd() * 7, col(85, 50), R); p.base = 10; p.spin = 0; break;
          case 'hearts': p.spr = simpleSprite('heart', 4 + rnd() * 5, col(65), R); p.base = 9; break;
          case 'confetti': p.spr = simpleSprite('confetti', 3 + rnd() * 3, hsl2rgb(rnd() * 360, 85, 60), R); p.base = 14; p.spin *= 3; break;
          case 'rain': p.spr = simpleSprite('rain', 6 + rnd() * 8, col(80, 40), R); p.base = 90; p.spin = 0; p.sway = 0; p.rot0 = 0; break;
          case 'bats': p.spr = simpleSprite('bat', 6 + rnd() * 6, [20, 16, 26], R); p.base = 20; p.flap = true; p.spin *= 0.2; break;
          case 'notes': p.spr = simpleSprite('note', 5 + rnd() * 4, col(85, 60), R); p.base = 10; break;
        }
        p.speed = p.base * sz * s.pSpeed * R * (0.7 + rnd() * 0.6);
        p.scale = sz; list.push(p);
      }
      return list;
    }

    // ---------- lettering ----------
    buildText() {
      const { W, H, R, s } = this;
      const size = s.fontSize * R;
      const font = `${size}px "${s.font}", Impact, "Arial Black", sans-serif`;
      const meas = document.createElement('canvas').getContext('2d'); meas.font = font;
      const chars = [...(s.text || ' ')];
      const widths = chars.map(ch => meas.measureText(ch).width * s.stretch);
      const total = widths.reduce((a, b) => a + b, 0) + s.spacing * R * (chars.length - 1);
      const heroPad = s.hero !== 'none' ? 110 * R : 0;
      const scale = Math.min(1, (W - 60 * R - heroPad) / total);
      let cx = W / 2 + s.textX * R;
      if (s.align === 'center' && s.hero !== 'none') cx += (s.heroSide === 'right' ? -1 : 1) * heroPad * 0.35;
      if (s.align === 'left') cx = 40 * R + heroPad * (s.heroSide === 'left' ? 1 : 0) + total * scale / 2 + s.textX * R;
      if (s.align === 'right') cx = W - 40 * R - heroPad * (s.heroSide === 'right' ? 1 : 0) - total * scale / 2 + s.textX * R;
      const subH = s.sub ? s.subSize * R * 1.1 : 0;
      const cy = H / 2 + s.textY * R - subH * 0.45;
      const x0 = cx - (total * scale) / 2;
      const draw = (ctx, fill, dx = 0, dy = 0, stroke = null) => {
        ctx.save(); ctx.translate(dx, dy); ctx.transform(1, 0, -s.slant, 1, s.slant * cy, 0);
        ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = fill;
        let x = x0;
        for (let i = 0; i < chars.length; i++) {
          ctx.save(); ctx.translate(x, cy); ctx.scale(s.stretch * scale, scale);
          if (stroke) { ctx.strokeStyle = stroke.color; ctx.lineWidth = stroke.width / scale; ctx.lineJoin = 'round'; ctx.strokeText(chars[i], 0, 0); } else ctx.fillText(chars[i], 0, 0);
          ctx.restore(); x += widths[i] * scale + s.spacing * R * scale;
        }
        ctx.restore();
      };
      const glyphs = (fill, dx = 0, dy = 0, stroke = null) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), fill, dx, dy, stroke); return c; };
      // palette
      let metal;
      if (s.fill === 'metal') metal = METALS[s.metal] || METALS.gold;
      else { const a = hex2rgb(s.color1), b = hex2rgb(s.color2); metal = s.fill === 'flat' ? [rgb2hex(a), rgb2hex(a), rgb2hex(shade(a, 0.85)), rgb2hex(a), rgb2hex(a)] : [rgb2hex(mix(a, [255, 255, 255], 0.45)), rgb2hex(a), rgb2hex(b), rgb2hex(mix(a, b, 0.5)), rgb2hex(mix(a, [255, 255, 255], 0.15))]; }
      const top = hex2rgb(metal[0]), band = hex2rgb(metal[2]), main = hex2rgb(metal[1]);
      const probe = glyphs('#fff'); const pd = probe.getContext('2d').getImageData(0, 0, W, H).data;
      let ty0 = H, ty1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 4) if (pd[(y * W + x) * 4 + 3] > 128) { if (y < ty0) ty0 = y; if (y > ty1) ty1 = y; break; }
      if (ty1 <= ty0) { ty0 = cy - size / 2; ty1 = cy + size / 2; }
      this.textBox = { ty0, ty1, cx, cy, scale };
      const layer = document.createElement('canvas'); layer.width = W; layer.height = H; const g = layer.getContext('2d');
      const lightFromRight = !s.sun || s.sunSide === 'right';
      const ex = lightFromRight ? -1 : 1, lx = lightFromRight ? 1 : -1;
      const grad = g.createLinearGradient(0, (ty0 - cy) / scale, 0, (ty1 - cy) / scale);
      if (s.fill === 'metal' || s.fill === 'gradient') { grad.addColorStop(0, metal[0]); grad.addColorStop(0.38, metal[1]); grad.addColorStop(0.5, metal[2]); grad.addColorStop(0.6, metal[3]); grad.addColorStop(1, metal[4]); }
      else { grad.addColorStop(0, metal[1]); grad.addColorStop(1, metal[1]); }
      const face = glyphs(grad);
      if (s.fill === 'neon') {
        // hollow glowing tube letters
        const col = hex2rgb(s.color1);
        g.save(); g.shadowColor = rgb(col, 1); g.shadowBlur = 18 * R; for (let i = 0; i < 3; i++) g.drawImage(glyphs('rgba(0,0,0,0)', 0, 0, { color: rgb(col, 0.9), width: 3 * R }), 0, 0); g.restore();
        g.drawImage(glyphs('rgba(0,0,0,0)', 0, 0, { color: '#ffffff', width: 1.6 * R }), 0, 0);
        g.globalAlpha = 0.18; g.drawImage(glyphs(rgb(col)), 0, 0); g.globalAlpha = 1;
        this.textLayer = layer; this.faceMask = face; this.textGlow = null; return;
      }
      // drop shadow + extrusion
      g.save(); g.filter = `blur(${5 * R}px)`; g.globalAlpha = 0.7; g.drawImage(glyphs('#000', ex * (s.depth + 4) * R, (s.depth + 7) * R), 0, 0); g.restore();
      const sideDark = shade(band, 0.45), sideLit = shade(band, 0.9);
      for (let i = s.depth * R; i >= 1; i--) draw(g, rgb(mix(sideLit, sideDark, i / (s.depth * R))), ex * i, i);
      g.drawImage(face, 0, 0);
      const b = s.bevel * R;
      if (b > 0) {
        const rim = (color, dx, dy) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const cc = c.getContext('2d'); draw(cc, color); cc.globalCompositeOperation = 'destination-out'; draw(cc, '#000', dx, dy); cc.globalCompositeOperation = 'destination-in'; cc.drawImage(face, 0, 0); return c; };
        g.drawImage(rim(rgb(mix(top, [255, 255, 255], 0.4), 0.9), -lx * b, b), 0, 0);
        g.drawImage(rim(rgb(shade(band, 0.6), 0.85), lx * b, -b), 0, 0);
        g.drawImage(rim(rgb(mix(top, [255, 255, 255], 0.6), 0.55), -lx * b * 0.45, b * 0.45), 0, 0);
      }
      if (s.outline) { const oc = s.outlineColor ? rgb(hex2rgb(s.outlineColor)) : rgb(shade(band, 0.3)); g.globalCompositeOperation = 'destination-over'; const o = glyphs('rgba(0,0,0,0)', 0, 0, { color: oc, width: 2.2 * R }); g.drawImage(o, 0, 0); for (let i = 1; i <= s.depth * R; i++) g.drawImage(o, ex * i, i); g.globalCompositeOperation = 'source-over'; }
      // subtitle
      if (s.sub) {
        g.save(); g.font = `${s.subSize * R}px "${s.font}", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 4 * R; g.shadowOffsetY = 2 * R;
        g.fillStyle = s.subColor; g.letterSpacing = `${4 * R}px`;
        g.fillText(s.sub, cx, ty1 + s.subSize * R * 0.8); g.restore();
      }
      this.textLayer = layer; this.faceMask = face;
      const glow = document.createElement('canvas'); glow.width = W; glow.height = H; const gg = glow.getContext('2d');
      gg.filter = `blur(${14 * R}px)`; gg.drawImage(glyphs(s.glowColor ? s.glowColor : rgb(main)), 0, 0); this.textGlow = glow;
    }

    // ---------- one frame ----------
    render(target, t) {
      const { W, H, R, s, ctx } = this;
      if (!this.textLayer) this.buildText();
      const wind = Math.sin(t * TAU) * s.wind;
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
      ctx.drawImage(this.bg, 0, 0);
      if (s.texture === 'fog') { ctx.globalCompositeOperation = 'lighter'; const spr = blobSprite(this.fogTint); for (const f of this.fogs) { const x = ((f.x + t * 0.35 * f.sp) % 1) * (W + 2 * f.r) - f.r, y = f.y * H + Math.sin(t * TAU + f.ph) * 5 * R; ctx.globalAlpha = f.a * s.textureStrength; ctx.drawImage(spr, x - f.r, y - f.r, f.r * 2, f.r * 2); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      if (s.dapple) { ctx.globalCompositeOperation = 'lighter'; const spr = blobSprite(mix(this.fogTint, [255, 255, 255], 0.3)); for (const d of this.dapples) { const x = ((d.x + t * 0.5 * d.sp) % 1) * (W + 2 * d.r) - d.r, y = d.y * H + Math.sin(t * TAU + d.ph) * 6 * R; ctx.globalAlpha = d.a; ctx.drawImage(spr, x - d.r, y - d.r, d.r * 2, d.r * 2); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      ctx.drawImage(this.vig, 0, 0);
      // lightning
      if (this.bolts.length) {
        const col = hex2rgb(s.lightningColor);
        for (const b of this.bolts) { const ph = (t - b.on + 1) % 1; if (ph >= b.width) continue; const q = ph / b.width, k = Math.pow(Math.sin(q * Math.PI), 0.6) * (0.75 + 0.25 * Math.sin(q * 40));
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = rgb(col, 0.9); ctx.shadowBlur = 14 * R * k;
          ctx.strokeStyle = rgb(col, 0.35 * k); ctx.lineWidth = 4 * R; ctx.beginPath(); for (const [ax, ay, bx, by] of b.segs) { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); } ctx.stroke();
          ctx.strokeStyle = rgb(mix(col, [255, 255, 255], 0.7), k); ctx.lineWidth = 1.2 * R; ctx.stroke(); ctx.restore();
          const gr = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.6); gr.addColorStop(0, rgb(col, 0.12 * k)); gr.addColorStop(1, rgb(col, 0)); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
      }
      // sun
      if (s.sun) {
        const sx = s.sunSide === 'right' ? W - 16 * R : 16 * R, sy = -10 * R, sc = hex2rgb(s.sunColor), k = s.sunStrength;
        if (!this.sunLayer || this.sunKey !== `${s.sunSide}|${s.sunColor}|${k}`) {
          this.sunKey = `${s.sunSide}|${s.sunColor}|${k}`;
          const L = document.createElement('canvas'); L.width = W; L.height = H; const g = L.getContext('2d');
          const big = g.createRadialGradient(sx, sy, 0, sx, sy, 330 * R); big.addColorStop(0, rgb(sc, 0.45 * k)); big.addColorStop(0.25, rgb(sc, 0.12 * k)); big.addColorStop(1, rgb(sc, 0)); g.fillStyle = big; g.fillRect(0, 0, W, H);
          const core = g.createRadialGradient(sx, sy, 0, sx, sy, 60 * R); core.addColorStop(0, rgb([255, 255, 255], 0.95 * k)); core.addColorStop(0.2, rgb(sc, 0.6 * k)); core.addColorStop(1, rgb(sc, 0)); g.fillStyle = core; g.fillRect(sx - 60 * R, sy - 60 * R, 120 * R, 120 * R);
          const streak = g.createLinearGradient(sx - 340 * R, 0, sx + 340 * R, 0); streak.addColorStop(0, rgb(sc, 0)); streak.addColorStop(0.5, rgb(sc, 0.5 * k)); streak.addColorStop(1, rgb(sc, 0)); g.fillStyle = streak; g.fillRect(sx - 340 * R, sy + 15 * R, 680 * R, 2 * R);
          this.sunLayer = L;
          // rays drawn once into a square sprite, rotated per frame
          const RS = 760 * R, rays = document.createElement('canvas'); rays.width = rays.height = RS; const rg = rays.getContext('2d'); rg.translate(RS / 2, RS / 2);
          for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, len = (260 + 120 * Math.sin(i * 2.3)) * R, w = 0.07 + 0.04 * Math.sin(i * 1.7); const gr = rg.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len); gr.addColorStop(0, rgb(sc, 0.16 * k)); gr.addColorStop(1, rgb(sc, 0)); rg.fillStyle = gr; rg.beginPath(); rg.moveTo(0, 0); rg.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len); rg.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len); rg.closePath(); rg.fill(); }
          this.sunRays = rays;
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.sunLayer, 0, 0);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * TAU / 8); ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * TAU); ctx.drawImage(this.sunRays, -this.sunRays.width / 2, -this.sunRays.height / 2); ctx.restore();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      // particles behind the text (far ones)
      this.drawParticles(t, p => p.depth < 0.95);
      // word
      const pulse = s.anim === 'pulse' ? 0.6 + 0.4 * Math.sin(t * TAU * 2) : 1;
      if (this.textGlow && s.glow > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = s.glow * pulse; ctx.drawImage(this.textGlow, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      if (s.anim === 'float') { ctx.save(); ctx.translate(0, Math.sin(t * TAU) * 3 * R); ctx.drawImage(this.textLayer, 0, 0); ctx.restore(); }
      else if (s.anim === 'flicker' && s.fill === 'neon') { ctx.globalAlpha = (Math.sin(t * TAU * 7) > 0.92 || Math.sin(t * TAU * 13 + 2) > 0.97) ? 0.55 : 1; ctx.drawImage(this.textLayer, 0, 0); ctx.globalAlpha = 1; }
      else ctx.drawImage(this.textLayer, 0, 0);
      if (s.anim === 'sheen' || s.anim === 'shimmer') {
        if (!this.sheenCanvas) { this.sheenCanvas = document.createElement('canvas'); this.sheenCanvas.width = W; this.sheenCanvas.height = H; }
        const band = this.sheenCanvas, bc = band.getContext('2d'); bc.setTransform(1, 0, 0, 1, 0, 0); bc.globalCompositeOperation = 'source-over'; bc.clearRect(0, 0, W, H);
        if (s.anim === 'sheen') { const sx = -300 * R + (W + 600 * R) * t; const gr = bc.createLinearGradient(sx - 60 * R, 0, sx + 60 * R, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,240,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); bc.fillStyle = gr; bc.transform(1, 0, -0.5, 1, H * 0.25, 0); bc.fillRect(-W, -H, W * 3, H * 3); }
        else { for (let i = 0; i < 4; i++) { const sx = ((t + i / 4) % 1) * (W + 200 * R) - 100 * R; const gr = bc.createLinearGradient(sx - 40 * R, 0, sx + 40 * R, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); bc.fillStyle = gr; bc.fillRect(0, 0, W, H); } }
        bc.globalCompositeOperation = 'destination-in'; bc.drawImage(this.faceMask, 0, 0);
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(band, 0, 0); ctx.globalCompositeOperation = 'source-over';
      }
      // hero
      if (s.hero === 'branch' || s.hero === 'branch-both') {
        const side = m => { ctx.save(); if (m < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
          this.drawBranch(bezier([-20 * R, 150 * R], [(40 + wind * 2) * R, 118 * R], [(90 + wind * 4) * R, 100 * R], [(150 + wind * 6) * R, 96 * R]), this.branch2Leaves, t, 3.5, 3, 0.85);
          this.drawBranch(bezier([-30 * R, -20 * R], [(60 + wind * 2) * R, 20 * R], [(120 + wind * 6) * R, 70 * R], [(205 + wind * 8) * R, 125 * R]), this.branchLeaves, t, 5.5, 5, 1); ctx.restore(); };
        if (s.hero === 'branch-both') { side(1); side(-1); } else side(s.heroSide === 'right' ? -1 : 1);
      } else if (s.hero === 'image' && s.heroImage) {
        const im = s.heroImage, size = Math.min(H * 0.8, 96 * R) * s.heroSize, x = s.heroSide === 'right' ? W - 30 * R - size / 2 : 30 * R + size / 2, y = H / 2 + (s.heroFloat ? Math.sin(t * TAU) * 3 * R : 0);
        ctx.save();
        if (s.heroGlow) { ctx.shadowColor = 'rgba(255,255,255,0.35)'; ctx.shadowBlur = 18 * R; }
        if (s.heroRound) { ctx.beginPath(); ctx.arc(x, y, size / 2, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.clip(); }
        const sc = Math.max(size / im.width, size / im.height);
        ctx.drawImage(im, x - im.width * sc / 2, y - im.height * sc / 2, im.width * sc, im.height * sc);
        ctx.restore();
        if (s.heroRound) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2 * R; ctx.beginPath(); ctx.arc(x, y, size / 2, 0, TAU); ctx.stroke(); }
      }
      // near particles in front
      this.drawParticles(t, p => p.depth >= 0.95);
      // border
      if (s.border !== 'none') {
        const bcol = hex2rgb(s.borderColor), inset = 6 * R;
        ctx.save(); ctx.strokeStyle = rgb(bcol, 0.9); ctx.lineWidth = 2 * R; ctx.shadowColor = rgb(bcol, 0.8); ctx.shadowBlur = s.border === 'glow' ? 10 * R : 0;
        if (s.border === 'lines') { ctx.beginPath(); ctx.moveTo(0, 1.5 * R); ctx.lineTo(W, 1.5 * R); ctx.moveTo(0, H - 1.5 * R); ctx.lineTo(W, H - 1.5 * R); ctx.stroke(); }
        else { ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset); if (s.border === 'double') { ctx.lineWidth = R; ctx.strokeRect(inset + 5 * R, inset + 5 * R, W - 2 * inset - 10 * R, H - 2 * inset - 10 * R); } }
        if (s.corners) { const L = 22 * R; ctx.lineWidth = 3 * R; for (const [cx, cy, sx, sy] of [[inset, inset, 1, 1], [W - inset, inset, -1, 1], [inset, H - inset, 1, -1], [W - inset, H - inset, -1, -1]]) { ctx.beginPath(); ctx.moveTo(cx, cy + sy * L); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * L, cy); ctx.stroke(); } }
        ctx.restore();
      }
      const tg = target.getContext('2d'); tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'high'; tg.clearRect(0, 0, target.width, target.height); tg.drawImage(this.off, 0, 0, target.width, target.height);
    }

    drawParticles(t, filter) {
      const { ctx, W, H, R, s } = this;
      for (const p of this.parts) {
        if (!filter(p)) continue;
        const travel = p.speed * t * s.seconds, span = H + 60 * R, spanX = W + 60 * R;
        let x = p.x, y = p.y;
        if (s.pDir === 'fall') y = ((p.y + travel) % span) - 30 * R;
        else if (s.pDir === 'rise') y = ((p.y - travel) % span + span) % span - 30 * R;
        else if (s.pDir === 'left') x = ((p.x - travel) % spanX + spanX) % spanX - 30 * R;
        else if (s.pDir === 'right') x = ((p.x + travel) % spanX) - 30 * R;
        if (s.pDir === 'fall' || s.pDir === 'rise' || s.pDir === 'still') x += p.sway * Math.sin(t * TAU + p.ph) * (s.pDir === 'still' ? 0.4 : 1) + (s.pDir !== 'still' ? wind2(t, s.wind, R) : 0);
        else y += p.sway * 0.5 * Math.sin(t * TAU + p.ph);
        let alpha = s.pOpacity * (0.6 + 0.4 * p.depth);
        if (p.twinkle) alpha *= 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * TAU * 2 + p.ph));
        const ang = p.rot0 + p.spin * Math.sin(t * TAU + p.ph);
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = alpha;
        if (p.glow) ctx.globalCompositeOperation = 'lighter';
        const sc = p.scale * (p.depth < 0.95 ? 0.85 : 1);
        if (p.flap) ctx.scale(sc, sc * (0.5 + 0.5 * Math.abs(Math.sin(t * TAU * 6 + p.ph)))); else ctx.scale(sc, sc);
        const spr = p.baked || (p.baked = bake(p.spr, p.depth, R, p.glow));
        ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
        ctx.restore();
      }
    }

    drawBranch(pts, leaves, t, width, shadow, alpha) {
      const { ctx, R } = this;
      ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // one soft shadow pass for the whole stem, then the tapered stem without shadows (cheap)
      ctx.save(); ctx.translate(-shadow * R, shadow * R); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = width * 0.8 * R; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = '#2c3c1c';
      for (let i = 0; i < pts.length - 1; i += 2) { ctx.lineWidth = Math.max(1.5, width * (1 - i / pts.length)) * R; ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[Math.min(pts.length - 1, i + 2)][0], pts[Math.min(pts.length - 1, i + 2)][1]); ctx.stroke(); }
      for (const L of leaves) {
        const i = Math.round(L.t * (pts.length - 1)); const [x, y] = pts[i]; const n = pts[Math.min(pts.length - 1, i + 1)];
        const a = Math.atan2(-(n[1] - y), n[0] - x), flutter = 0.12 * Math.sin(t * TAU * 2 + L.ph), angle = a + L.side * 0.95 + L.tilt + flutter, r = L.size * 0.1 * R;
        const spr = L.baked || (L.baked = bake(L.spr, 1, R, false));
        ctx.save(); ctx.translate(x + Math.cos(angle) * r, y - Math.sin(angle) * r); ctx.rotate(-angle);
        ctx.drawImage(spr, -L.spr.width * 0.05 - 8 * R, -spr.height / 2); ctx.restore();
      }
      ctx.restore();
    }
  }
  const wind2 = (t, w, R) => Math.sin(t * TAU) * w * 4 * R;
  // Pre-renders a particle with its soft shadow and depth-of-field blur, so each frame is a single drawImage
  const bakeCache = new Map();
  function bake(spr, depth, R, glow) {
    const key = `${spr.width}x${spr.height}|${Math.round(depth * 10)}|${glow ? 1 : 0}|${R}`;
    const inner = bakeCache.get(spr) || new Map(); bakeCache.set(spr, inner);
    if (inner.has(key)) return inner.get(key);
    const pad = 8 * R, c = document.createElement('canvas'); c.width = spr.width + pad * 2; c.height = spr.height + pad * 2; const g = c.getContext('2d');
    if (depth < 0.8) g.filter = `blur(${(0.8 - depth) * 3 * R}px)`;
    if (!glow) { g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 3 * R; g.shadowOffsetX = -2 * R; g.shadowOffsetY = 3 * R; }
    g.drawImage(spr, pad, pad); inner.set(key, c); return c;
  }

  global.BannerKit = { Banner, DEFAULTS, METALS, PARTICLES, TEXTURES };
})(window);
