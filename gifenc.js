/* Tiny GIF encoder: median-cut global palette, optional Floyd–Steinberg dithering, LZW.
   Usage: const enc = new GifEncoder(w, h, { colors: 255, dither: true, delayMs: 40 });
          frames.forEach(imgData => enc.addFrame(imgData));  // ImageData from a canvas
          const blob = enc.finish(); */
(function (global) {
  // Median cut over a packed sample buffer (one 24-bit int per pixel) — typed arrays, no per-pixel objects
  function medianCut(samples, maxColors) {
    const px = Uint32Array.from(samples);
    const R = v => (v >> 16) & 255, G = v => (v >> 8) & 255, B = v => v & 255;
    const stats = (a, lo, hi) => { let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0; for (let i = lo; i < hi; i++) { const v = a[i], r = R(v), g = G(v), b = B(v); if (r < r0) r0 = r; if (r > r1) r1 = r; if (g < g0) g0 = g; if (g > g1) g1 = g; if (b < b0) b0 = b; if (b > b1) b1 = b; } return [r1 - r0, g1 - g0, b1 - b0]; };
    let boxes = [{ lo: 0, hi: px.length }];
    for (const bx of boxes) { const d = stats(px, bx.lo, bx.hi); bx.ch = d[1] >= d[0] && d[1] >= d[2] ? 1 : d[0] >= d[2] ? 0 : 2; bx.score = Math.max(...d) * Math.log2(bx.hi - bx.lo + 1); }
    while (boxes.length < maxColors) {
      let bi = -1, best = -1; for (let i = 0; i < boxes.length; i++) if (boxes[i].hi - boxes[i].lo > 1 && boxes[i].score > best) { best = boxes[i].score; bi = i; }
      if (bi < 0) break;
      const box = boxes[bi], shift = box.ch === 0 ? 16 : box.ch === 1 ? 8 : 0;
      const sub = px.subarray(box.lo, box.hi); sub.sort((a, b) => ((a >> shift) & 255) - ((b >> shift) & 255));
      const mid = box.lo + ((box.hi - box.lo) >> 1);
      const parts = [{ lo: box.lo, hi: mid }, { lo: mid, hi: box.hi }];
      for (const bx of parts) { const d = stats(px, bx.lo, bx.hi); bx.ch = d[1] >= d[0] && d[1] >= d[2] ? 1 : d[0] >= d[2] ? 0 : 2; bx.score = Math.max(...d) * Math.log2(bx.hi - bx.lo + 1); }
      boxes.splice(bi, 1, ...parts);
    }
    return boxes.map(bx => { let r = 0, g = 0, b = 0; for (let i = bx.lo; i < bx.hi; i++) { const v = px[i]; r += R(v); g += G(v); b += B(v); } const n = bx.hi - bx.lo || 1; return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]; });
  }

  class ByteWriter {
    constructor() { this.chunks = []; this.buf = new Uint8Array(1 << 16); this.pos = 0; }
    byte(b) { if (this.pos >= this.buf.length) this.flush(); this.buf[this.pos++] = b & 255; }
    bytes(arr) { for (const b of arr) this.byte(b); }
    short(v) { this.byte(v & 255); this.byte((v >> 8) & 255); }
    str(s) { for (let i = 0; i < s.length; i++) this.byte(s.charCodeAt(i)); }
    flush() { this.chunks.push(this.buf.slice(0, this.pos)); this.pos = 0; }
    blob() { this.flush(); return new Blob(this.chunks, { type: 'image/gif' }); }
  }

  const lzwTable = new Int32Array(4096 * 256); // (prefix code, next byte) → code
  // LZW with sub-block packaging (GIF89a)
  function lzwEncode(indices, minCodeSize, out) {
    const clearCode = 1 << minCodeSize, eoi = clearCode + 1;
    let codeSize = minCodeSize + 1, next = eoi + 1;
    const dict = lzwTable; dict.fill(-1);
    let acc = 0, nbits = 0;
    const block = []; // sub-block buffer
    const emit = code => {
      acc |= code << nbits; nbits += codeSize;
      while (nbits >= 8) {
        block.push(acc & 255); acc >>>= 8; nbits -= 8;
        if (block.length === 255) { out.byte(255); out.bytes(block); block.length = 0; }
      }
    };
    out.byte(minCodeSize);
    emit(clearCode);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      const found = dict[key];
      if (found >= 0) { prefix = found; continue; }
      emit(prefix);
      if (next < 4096) {
        dict[key] = next++;
        if (next - 1 === (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode); dict.fill(-1); next = eoi + 1; codeSize = minCodeSize + 1;
      }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (nbits > 0) block.push(acc & 255);
    if (block.length) { out.byte(block.length); out.bytes(block); }
    out.byte(0);
  }

  class GifEncoder {
    constructor(width, height, { colors = 255, dither = true, delayMs = 40, sampleEvery = 3, refine = 0, ditherStrength = 0.6 } = {}) {
      this.w = width; this.h = height; this.colors = Math.min(255, colors); this.dither = dither; this.refine = refine; this.ditherStrength = ditherStrength;
      this.delay = Math.max(2, Math.round(delayMs / 10)); this.sampleEvery = sampleEvery;
      this.frames = []; this.samples = [];
    }
    /** Collects frames; the palette is built from all of them in finish() */
    addFrame(imageData) {
      const d = imageData.data;
      this.frames.push(d);
      if (this.frames.length % this.sampleEvery === 1 || this.sampleEvery === 1) {
        for (let i = 0; i < d.length; i += 4 * 7) this.samples.push((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      }
    }
    finish(onProgress) {
      let pal = medianCut(this.samples, this.colors);
      while (pal.length < 2) pal.push([0, 0, 0]);
      // Optional k-means passes: moves each palette entry to the centre of the colours it actually serves
      for (let pass = 0; pass < this.refine; pass++) {
        const sum = new Float64Array(pal.length * 3), cnt = new Int32Array(pal.length);
        const pr = Int32Array.from(pal, c => c[0]), pg = Int32Array.from(pal, c => c[1]), pb = Int32Array.from(pal, c => c[2]);
        for (const v of this.samples) {
          const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255; let best = 0, bd = 1e9;
          for (let i = 0; i < pal.length; i++) { const dr = pr[i] - r, dg = pg[i] - g, db = pb[i] - b, d = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (d < bd) { bd = d; best = i; } }
          sum[best * 3] += r; sum[best * 3 + 1] += g; sum[best * 3 + 2] += b; cnt[best]++;
        }
        pal = pal.map((c, i) => cnt[i] ? [Math.round(sum[i * 3] / cnt[i]), Math.round(sum[i * 3 + 1] / cnt[i]), Math.round(sum[i * 3 + 2] / cnt[i])] : c);
      }
      const size = 1 << Math.ceil(Math.log2(pal.length));
      const palBytes = new Uint8Array(size * 3);
      pal.forEach((c, i) => { palBytes[i * 3] = c[0]; palBytes[i * 3 + 1] = c[1]; palBytes[i * 3 + 2] = c[2]; });
      const cache = new Int16Array(32768).fill(-1); // 15-bit colour → nearest index
      const pr = Int32Array.from(pal, c => c[0]), pg = Int32Array.from(pal, c => c[1]), pb = Int32Array.from(pal, c => c[2]), pn = pal.length;
      const nearest = (r, g, b) => {
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        let idx = cache[key];
        if (idx >= 0) return idx;
        let best = 0, bd = 1e9;
        for (let i = 0; i < pn; i++) {
          const dr = pr[i] - r, dg = pg[i] - g, db = pb[i] - b;
          const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
          if (dist < bd) { bd = dist; best = i; }
        }
        cache[key] = best; return best;
      };
      const out = new ByteWriter();
      out.str('GIF89a'); out.short(this.w); out.short(this.h);
      out.byte(0xF0 | (Math.log2(size) - 1)); out.byte(0); out.byte(0);
      out.bytes(palBytes);
      out.bytes([0x21, 0xFF, 0x0B]); out.str('NETSCAPE2.0'); out.bytes([3, 1, 0, 0, 0]); // loop forever
      const w = this.w, h = this.h, ds = this.ditherStrength;
      const idx = new Uint8Array(w * h);
      const err = this.dither ? new Float32Array((w + 2) * 3 * 2) : null;
      this.frames.forEach((d, fi) => {
        if (this.dither) {
          err.fill(0);
          for (let y = 0; y < h; y++) {
            const cur = (y & 1) * (w + 2) * 3, nxt = ((y + 1) & 1) * (w + 2) * 3;
            for (let i = nxt; i < nxt + (w + 2) * 3; i++) err[i] = 0;
            for (let x = 0; x < w; x++) {
              const p = (y * w + x) * 4, e = cur + (x + 1) * 3;
              const r = clamp(d[p] + err[e]), g = clamp(d[p + 1] + err[e + 1]), b = clamp(d[p + 2] + err[e + 2]);
              const k = nearest(r, g, b); idx[y * w + x] = k;
              const er = (r - pr[k]) * ds, eg = (g - pg[k]) * ds, eb = (b - pb[k]) * ds; // damped Floyd–Steinberg
              err[e + 3] += er * 7 / 16; err[e + 4] += eg * 7 / 16; err[e + 5] += eb * 7 / 16;
              const n = nxt + x * 3;
              err[n] += er * 3 / 16; err[n + 1] += eg * 3 / 16; err[n + 2] += eb * 3 / 16;
              err[n + 3] += er * 5 / 16; err[n + 4] += eg * 5 / 16; err[n + 5] += eb * 5 / 16;
              err[n + 6] += er / 16; err[n + 7] += eg / 16; err[n + 8] += eb / 16;
            }
          }
        } else {
          for (let i = 0, p = 0; i < w * h; i++, p += 4) idx[i] = nearest(d[p], d[p + 1], d[p + 2]);
        }
        out.bytes([0x21, 0xF9, 4, 0x04, this.delay & 255, (this.delay >> 8) & 255, 0, 0]); // GCE: disposal 1
        out.byte(0x2C); out.short(0); out.short(0); out.short(w); out.short(h); out.byte(0);
        lzwEncode(idx, Math.max(2, Math.log2(size)), out);
        if (onProgress) onProgress((fi + 1) / this.frames.length);
      });
      out.byte(0x3B);
      return out.blob();
    }
  }
  const clamp = v => (v < 0 ? 0 : v > 255 ? 255 : v);
  global.GifEncoder = GifEncoder;
})(typeof window !== 'undefined' ? window : globalThis);
