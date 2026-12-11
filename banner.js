/* Leaf Banner renderer: draws one frame of the animated banner onto a canvas from a settings object.
   Everything is drawn at 2x and scaled down for smooth edges. */
(function (global) {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // Deterministic random so the scene doesn't change between frames or renders
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hex2rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb = (c, a = 1) => `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const shade = (c, k) => c.map(v => clamp(v * k, 0, 255));
  const hsl2rgb = (h, s, l) => {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0) * 255, f(8) * 255, f(4) * 255];
  };

  // Lettering colour schemes: [top, upper, band (dark), lower, bottom]
  const METALS = {
    gold: ['#fff6c8', '#f0c45c', '#96601c', '#cd9637', '#fad778'],
    silver: ['#ffffff', '#d9e2ea', '#6f7c89', '#b7c3cf', '#eef3f7'],
    emerald: ['#d6ffe4', '#6fdc96', '#145e32', '#3aa864', '#9aeab6'],
    rose: ['#ffe3ea', '#f29bb4', '#8a2d4c', '#d0668a', '#f7b7c8'],
    copper: ['#ffe2cc', '#e39a62', '#7a3d1a', '#b8673a', '#f0b78e'],
    sapphire: ['#e0ecff', '#7fa6f5', '#1f3a8a', '#4a6fd1', '#a9c1fb'],
    obsidian: ['#9a9a9a', '#4a4a4a', '#0b0b0b', '#2a2a2a', '#6a6a6a'],
  };

  const DEFAULTS = {
    text: 'INFORMATION', font: 'Anton', fontSize: 72, stretch: 1.28, spacing: 12, slant: 0.1, textX: 75, textY: 0,
    metal: 'gold', custom: ['#fff6c8', '#96601c'], depth: 6, bevel: 2.2, sheen: true, outline: true,
    bgHue: 135, bgSat: 60, bgLight: 11, dapple: true, bokeh: true, vignette: 0.55,
    leafHue: 115, leafSat: 60, branch: true, branch2: true, loose: 6, side: 'left', wind: 1,
    sun: true, sunSide: 'right', sunStrength: 1, sunColor: '#fff5aa',
    width: 900, height: 120, fps: 25, seconds: 2.4, seed: 5,
  };

  // ---------- leaf sprite (drawn once per size/tint) ----------
  const leafCache = new Map();
  function leafSprite(size, hue, sat, lightShift, R) {
    const key = `${size}|${hue}|${sat}|${lightShift}|${R}`;
    if (leafCache.has(key)) return leafCache.get(key);
    const L = size * R, Wd = L * 0.44;
    const c = document.createElement('canvas'); c.width = Math.ceil(L * 2.2); c.height = Math.ceil(L * 1.1);
    const g = c.getContext('2d');
    g.translate(L * 0.1, c.height / 2);
    const path = new Path2D();
    path.moveTo(0, 0);
    path.bezierCurveTo(L * 0.25, -Wd, L * 0.7, -Wd * 0.85, L * 1.95, 0);
    path.bezierCurveTo(L * 0.7, Wd * 0.85, L * 0.25, Wd, 0, 0);
    const dark = hsl2rgb(hue, sat, 20 + lightShift), light = hsl2rgb(hue - 8, sat + 10, 52 + lightShift);
    const grad = g.createLinearGradient(0, Wd * 0.6, L * 1.9, -Wd * 0.6);
    grad.addColorStop(0, rgb(dark)); grad.addColorStop(0.55, rgb(mix(dark, light, 0.6))); grad.addColorStop(1, rgb(light));
    g.fillStyle = grad; g.fill(path);
    // soft lit top half
    g.save(); g.clip(path);
    const top = g.createLinearGradient(0, -Wd, 0, Wd);
    top.addColorStop(0, 'rgba(255,255,230,0.28)'); top.addColorStop(0.5, 'rgba(255,255,230,0)'); top.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = top; g.fillRect(-L, -L, L * 4, L * 2);
    // midrib + veins
    g.strokeStyle = rgb(shade(dark, 0.75), 0.75); g.lineWidth = Math.max(1, L * 0.035); g.lineCap = 'round';
    g.beginPath(); g.moveTo(L * 0.05, 0); g.lineTo(L * 1.85, 0); g.stroke();
    g.lineWidth = Math.max(0.6, L * 0.02);
    for (let i = 1; i <= 6; i++) {
      const x = L * 0.18 * i, len = Wd * (1 - i * 0.11);
      g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + L * 0.12, -len * 0.6, x + L * 0.3, -len * 0.95); g.stroke();
      g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + L * 0.12, len * 0.6, x + L * 0.3, len * 0.95); g.stroke();
    }
    g.restore();
    // rim light along the top edge
    g.strokeStyle = rgb(light, 0.35); g.lineWidth = Math.max(0.8, L * 0.025); g.stroke(path);
    leafCache.set(key, c);
    return c;
  }

  function drawLeaf(ctx, spr, x, y, angle, R, { shadow = 4, alpha = 1 } = {}) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(-angle);
    ctx.globalAlpha = alpha;
    if (shadow) { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = shadow * R; ctx.shadowOffsetX = -shadow * R * 0.6; ctx.shadowOffsetY = shadow * R; }
    ctx.drawImage(spr, -spr.width * 0.05, -spr.height / 2);
    ctx.restore();
  }

  function bezier(p0, p1, p2, p3, n = 40) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      pts.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
                u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
    }
    return pts;
  }

  // ---------- the scene (static parts cached per settings) ----------
  class Banner {
    constructor(settings) { this.set(settings); }
    set(s) {
      this.s = Object.assign({}, DEFAULTS, s);
      this.R = 2;
      this.W = this.s.width * this.R; this.H = this.s.height * this.R;
      this.off = document.createElement('canvas'); this.off.width = this.W; this.off.height = this.H;
      this.ctx = this.off.getContext('2d');
      this.buildScene();
      this.textLayer = null; // built lazily (fonts may still be loading)
    }

    buildScene() {
      const { W, H, R, s } = this; const rnd = rng(s.seed * 7919 + 1);
      this.rnd = rnd;
      // background base layer (static)
      const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
      const g = bg.getContext('2d');
      const base = hsl2rgb(s.bgHue, s.bgSat, s.bgLight), deep = hsl2rgb(s.bgHue + 5, s.bgSat, Math.max(2, s.bgLight * 0.35)), pool = hsl2rgb(s.bgHue - 8, s.bgSat, s.bgLight * 2.2);
      g.fillStyle = rgb(base); g.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { // painterly dabs
        const x = rnd() * W, y = rnd() * H, r = (40 + rnd() * 110) * R;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const c = rnd() < 0.5 ? deep : pool;
        gr.addColorStop(0, rgb(c, 0.5)); gr.addColorStop(1, rgb(c, 0));
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const px = W * (s.side === 'right' ? 0.44 : 0.56), pr = g.createRadialGradient(px, H / 2, 0, px, H / 2, W * 0.36);
      pr.addColorStop(0, rgb(pool, 0.55)); pr.addColorStop(1, rgb(pool, 0));
      g.fillStyle = pr; g.fillRect(0, 0, W, H);
      if (s.bokeh) {
        for (let i = 0; i < 30; i++) {
          const x = rnd() * W, y = rnd() * H, r = (3 + rnd() * 6) * R, a = 0.06 + rnd() * 0.16;
          const c = hsl2rgb(s.bgHue - 15, 70, 60);
          g.fillStyle = rgb(c, a); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
          g.strokeStyle = rgb(c, a * 1.3); g.lineWidth = R; g.stroke();
        }
      }
      this.bg = bg;
      // vignette (static)
      const vg = document.createElement('canvas'); vg.width = W; vg.height = H;
      const v = vg.getContext('2d');
      const vr = v.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
      vr.addColorStop(0, 'rgba(0,0,0,0)'); vr.addColorStop(1, `rgba(0,0,0,${s.vignette})`);
      v.fillStyle = vr; v.fillRect(0, 0, W, H);
      this.vig = vg;
      // dapple blobs
      this.dapples = Array.from({ length: 14 }, () => ({ x: rnd(), y: rnd(), r: (60 + rnd() * 120) * R, sp: 0.5 + rnd(), ph: rnd() * TAU, a: 0.05 + rnd() * 0.09 }));
      // leaves
      const sideSign = s.side === 'right' ? -1 : 1;
      this.loose = Array.from({ length: s.loose }, () => ({
        spr: leafSprite(9 + Math.floor(rnd() * 6), s.leafHue + rnd() * 20 - 10, s.leafSat, rnd() * 10 - 5, R),
        x: (40 + rnd() * 200) * R, y: rnd() * (H + 40 * R) - 20 * R, speed: (8 + rnd() * 8) * R, sway: (6 + rnd() * 8) * R,
        ph: rnd() * TAU, spin: rnd() * 1.4 - 0.7, rot0: rnd() * TAU, mirror: sideSign,
      }));
      if (s.side === 'both') this.loose.forEach((l, i) => { if (i % 2) l.mirror = -1; });
      this.branchLeaves = Array.from({ length: 9 }, (_, i) => ({ t: 0.12 + i * 0.1, side: i % 2 ? 1 : -1, size: 15 + Math.floor(rnd() * 7), tint: rnd() * 30 - 10, tilt: (rnd() - 0.5) * 0.5, ph: rnd() * TAU }));
      this.branch2Leaves = Array.from({ length: 4 }, (_, i) => ({ t: 0.3 + i * 0.17, side: i % 2 ? -1 : 1, size: 11 + Math.floor(rnd() * 5), tint: rnd() * 20 - 15, tilt: (rnd() - 0.5) * 0.3, ph: rnd() * TAU }));
      for (const L of [...this.branchLeaves, ...this.branch2Leaves]) L.spr = leafSprite(L.size, s.leafHue + L.tint, s.leafSat, 0, R);
    }

    // ---------- lettering (cached; rebuilt when fonts arrive) ----------
    buildText() {
      const { W, H, R, s } = this;
      const size = s.fontSize * R;
      const font = `${size}px "${s.font}", Impact, "Arial Black", sans-serif`;
      const meas = document.createElement('canvas').getContext('2d');
      meas.font = font;
      const chars = [...s.text];
      const widths = chars.map(ch => meas.measureText(ch).width * s.stretch);
      const total = widths.reduce((a, b) => a + b, 0) + s.spacing * R * (chars.length - 1);
      const scale = Math.min(1, (W - 60 * R) / total);
      const cx = W / 2 + s.textX * R * (s.side === 'right' ? -1 : s.side === 'both' ? 0 : 1) * 0.5;
      const x0 = cx - (total * scale) / 2;
      const cy = H / 2 + s.textY * R;
      const draw = (ctx, fill, dx = 0, dy = 0) => {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.transform(1, 0, -s.slant, 1, s.slant * cy, 0);
        ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.fillStyle = fill;
        let x = x0;
        for (let i = 0; i < chars.length; i++) {
          ctx.save(); ctx.translate(x, cy); ctx.scale(s.stretch * scale, scale);
          ctx.fillText(chars[i], 0, 0);
          ctx.restore();
          x += widths[i] * scale + s.spacing * R * scale;
        }
        ctx.restore();
      };
      const glyphs = (w, h, fill, dx, dy) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), fill, dx, dy); return c; };
      const metal = s.metal === 'custom' ? (() => { const a = hex2rgb(s.custom[0]), b = hex2rgb(s.custom[1]); const h = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''); return [h(mix(a, [255, 255, 255], 0.5)), h(a), h(b), h(mix(a, b, 0.55)), h(mix(a, [255, 255, 255], 0.2))]; })() : METALS[s.metal];
      const top = hex2rgb(metal[0]), band = hex2rgb(metal[2]);
      // measure vertical extent for the gradient
      const probe = glyphs(W, H, '#fff');
      const pd = probe.getContext('2d').getImageData(0, 0, W, H).data;
      let ty0 = H, ty1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 4) if (pd[(y * W + x) * 4 + 3] > 128) { if (y < ty0) ty0 = y; if (y > ty1) ty1 = y; break; }
      if (ty1 <= ty0) { ty0 = cy - size / 2; ty1 = cy + size / 2; }
      this.textBox = { ty0, ty1 };
      const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
      const g = layer.getContext('2d');
      const lightFromRight = (s.sunSide === 'right') === (s.sun !== false);
      const ex = lightFromRight ? -1 : 1; // extrusion falls away from the light
      // drop shadow
      g.save(); g.filter = `blur(${5 * R}px)`; g.globalAlpha = 0.7;
      g.drawImage(glyphs(W, H, '#000', ex * (s.depth + 4) * R, (s.depth + 7) * R), 0, 0); g.restore();
      // extrusion
      const sideDark = shade(band, 0.45), sideLit = shade(band, 0.9);
      for (let i = s.depth * R; i >= 1; i--) {
        const k = i / (s.depth * R);
        draw(g, rgb(mix(sideLit, sideDark, k)), ex * i, i);
      }
      // face: chrome bands
      // the gradient is read in glyph space (each glyph is translated to cy and scaled), so convert
      const grad = g.createLinearGradient(0, (ty0 - cy) / scale, 0, (ty1 - cy) / scale);
      grad.addColorStop(0, metal[0]); grad.addColorStop(0.38, metal[1]); grad.addColorStop(0.5, metal[2]); grad.addColorStop(0.6, metal[3]); grad.addColorStop(1, metal[4]);
      const face = glyphs(W, H, grad);
      g.drawImage(face, 0, 0);
      // bevel: light rim toward the light, dark rim away from it
      const b = s.bevel * R;
      const rim = (color, dx, dy) => {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const cc = c.getContext('2d');
        draw(cc, color);
        cc.globalCompositeOperation = 'destination-out'; draw(cc, '#000', dx, dy);
        cc.globalCompositeOperation = 'destination-in'; cc.drawImage(face, 0, 0);
        return c;
      };
      const lx = lightFromRight ? 1 : -1;
      g.globalCompositeOperation = 'source-over';
      g.drawImage(rim(rgb(mix(top, [255, 255, 255], 0.4), 0.9), -lx * b, b), 0, 0);       // highlight (top + light side)
      g.drawImage(rim(rgb(shade(band, 0.6), 0.85), lx * b, -b), 0, 0);                        // shade (bottom + far side)
      g.drawImage(rim(rgb(mix(top, [255, 255, 255], 0.6), 0.55), -lx * b * 0.45, b * 0.45), 0, 0); // thin inner line
      // outline
      if (s.outline) { g.globalCompositeOperation = 'destination-over'; draw(g, rgb(shade(band, 0.35)), 0, 0); const o = glyphs(W, H, rgb(shade(band, 0.3))); const oc = o.getContext('2d'); oc.globalCompositeOperation = 'source-over'; g.save(); g.filter = `blur(${0.6 * R}px)`; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) g.drawImage(o, dx * R, dy * R); g.restore(); }
      g.globalCompositeOperation = 'source-over';
      this.textLayer = layer; this.faceMask = face;
      // glow behind the word
      const glow = document.createElement('canvas'); glow.width = W; glow.height = H;
      const gg = glow.getContext('2d'); gg.filter = `blur(${14 * R}px)`; gg.globalAlpha = 0.5;
      gg.drawImage(glyphs(W, H, rgb(hex2rgb(metal[1]))), 0, 0);
      this.textGlow = glow;
    }

    // ---------- one frame ----------
    render(target, t) {
      const { W, H, R, s, ctx } = this;
      if (!this.textLayer) this.buildText();
      const wind = Math.sin(t * TAU) * s.wind;
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
      ctx.drawImage(this.bg, 0, 0);
      // dappled light drifting across
      if (s.dapple) {
        ctx.globalCompositeOperation = 'lighter';
        const c = hsl2rgb(s.bgHue - 20, 60, 55);
        for (const d of this.dapples) {
          const x = ((d.x + t * 0.5 * d.sp) % 1) * (W + 2 * d.r) - d.r, y = d.y * H + Math.sin(t * TAU + d.ph) * 6 * R;
          const gr = ctx.createRadialGradient(x, y, 0, x, y, d.r);
          gr.addColorStop(0, rgb(c, d.a)); gr.addColorStop(1, rgb(c, 0));
          ctx.fillStyle = gr; ctx.fillRect(x - d.r, y - d.r, d.r * 2, d.r * 2);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.drawImage(this.vig, 0, 0);
      // sun
      if (s.sun) {
        const sx = s.sunSide === 'right' ? W - 16 * R : 16 * R, sy = -10 * R, sc = hex2rgb(s.sunColor), k = s.sunStrength;
        ctx.globalCompositeOperation = 'lighter';
        const big = ctx.createRadialGradient(sx, sy, 0, sx, sy, 330 * R);
        big.addColorStop(0, rgb(sc, 0.45 * k)); big.addColorStop(0.25, rgb(sc, 0.12 * k)); big.addColorStop(1, rgb(sc, 0));
        ctx.fillStyle = big; ctx.fillRect(0, 0, W, H);
        // rays
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * TAU / 8);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU, len = (260 + 120 * Math.sin(i * 2.3 + t * TAU)) * R, w = 0.07 + 0.04 * Math.sin(i * 1.7 - t * TAU);
          const gr = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
          gr.addColorStop(0, rgb(sc, 0.16 * k)); gr.addColorStop(1, rgb(sc, 0));
          ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len); ctx.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, 60 * R);
        core.addColorStop(0, rgb([255, 255, 255], 0.95 * k)); core.addColorStop(0.2, rgb(sc, 0.6 * k)); core.addColorStop(1, rgb(sc, 0));
        ctx.fillStyle = core; ctx.fillRect(sx - 60 * R, sy - 60 * R, 120 * R, 120 * R);
        const streak = ctx.createLinearGradient(sx - 340 * R, 0, sx + 340 * R, 0);
        streak.addColorStop(0, rgb(sc, 0)); streak.addColorStop(0.5, rgb(sc, 0.5 * k)); streak.addColorStop(1, rgb(sc, 0));
        ctx.fillStyle = streak; ctx.fillRect(sx - 340 * R, sy + 15 * R, 680 * R, 2 * R);
        ctx.globalCompositeOperation = 'source-over';
      }
      // word
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(this.textGlow, 0, 0); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.textLayer, 0, 0);
      if (s.sheen) {
        ctx.save();
        const sx = -300 * R + (W + 600 * R) * t;
        const gr = ctx.createLinearGradient(sx - 60 * R, 0, sx + 60 * R, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,240,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        const band = document.createElement('canvas'); band.width = W; band.height = H; const bc = band.getContext('2d');
        bc.fillStyle = gr; bc.transform(1, 0, -0.5, 1, H * 0.25, 0); bc.fillRect(-W, -H, W * 3, H * 3);
        bc.globalCompositeOperation = 'destination-in'; bc.drawImage(this.faceMask, 0, 0);
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(band, 0, 0);
        ctx.restore(); ctx.globalCompositeOperation = 'source-over';
      }
      // leaves
      const drawSide = (mirror) => {
        ctx.save();
        if (mirror < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
        for (const L of this.loose) if (L.mirror === mirror || s.side !== 'both') {
          const y = ((L.y + L.speed * t * s.seconds) % (H + 50 * R)) - 25 * R;
          const x = L.x + L.sway * Math.sin(t * TAU + L.ph);
          drawLeaf(ctx, L.spr, x, y, L.rot0 + L.spin * Math.sin(t * TAU + L.ph), R, { shadow: 3, alpha: 0.8 });
        }
        if (s.branch2) this.drawBranch(bezier([-20 * R, 150 * R], [(40 + wind * 2) * R, 118 * R], [(90 + wind * 4) * R, 100 * R], [(150 + wind * 6) * R, 96 * R]), this.branch2Leaves, t, 3.5, 3, 0.85);
        if (s.branch) this.drawBranch(bezier([-30 * R, -20 * R], [(60 + wind * 2) * R, 20 * R], [(120 + wind * 6) * R, 70 * R], [(205 + wind * 8) * R, 125 * R]), this.branchLeaves, t, 5.5, 5, 1);
        ctx.restore();
      };
      if (s.side === 'both') { drawSide(1); drawSide(-1); } else drawSide(s.side === 'right' ? -1 : 1);
      // out
      const tg = target.getContext('2d');
      tg.clearRect(0, 0, target.width, target.height);
      tg.drawImage(this.off, 0, 0, target.width, target.height);
    }

    drawBranch(pts, leaves, t, width, shadow, alpha) {
      const { ctx, R } = this;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 3 * R; ctx.shadowOffsetX = -shadow * R; ctx.shadowOffsetY = shadow * R;
      ctx.strokeStyle = '#2c3c1c'; ctx.lineCap = 'round';
      for (let i = 0; i < pts.length - 1; i++) {
        ctx.lineWidth = Math.max(1.5, width * (1 - i / pts.length)) * R;
        ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
      }
      ctx.shadowColor = 'transparent';
      for (const L of leaves) {
        const i = Math.round(L.t * (pts.length - 1)); const [x, y] = pts[i]; const n = pts[Math.min(pts.length - 1, i + 1)];
        const a = Math.atan2(-(n[1] - y), n[0] - x);
        const flutter = 0.12 * Math.sin(t * TAU * 2 + L.ph);
        const angle = a + L.side * 0.95 + L.tilt + flutter;
        const r = L.size * 0.1 * R;
        drawLeaf(ctx, L.spr, x + Math.cos(angle) * r, y - Math.sin(angle) * r, angle, R, { shadow });
      }
      ctx.restore();
    }
  }

  global.LeafBanner = { Banner, DEFAULTS, METALS };
})(window);
