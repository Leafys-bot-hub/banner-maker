# Banner Forge

A free static website that makes animated banner GIFs (and WebM videos) for any Discord server: 3D metallic or neon lettering, themes, particles, your own logo, fonts and pictures. Everything runs in the visitor's browser; nothing is uploaded.

## Host it on GitHub Pages

1. Create a repository (for example `banner-forge`).
2. Upload `index.html`, `banner.js`, `gifenc.js` (and this README if you like) to its root.
3. **Settings → Pages** → *Deploy from a branch* → `main` and `/ (root)` → Save.
4. A minute later it's live at `https://YOUR-NAME.github.io/banner-forge/`.

No build step, no dependencies. Fonts come from Google Fonts; visitors can also upload their own `.ttf` / `.otf`.

## Features

- **15 themes** as starting points: Forest, Autumn, Winter, Inferno, Galaxy, Ocean, Sakura, Neon, Royal, Halloween, Christmas, Party, Love, Retro, Minimal — plus a 🎲 Surprise me button.
- **Text:** 27 display fonts or your own file, size, width, spacing, slant, alignment, position, and an optional small second line.
- **Lettering:** 10 metals (gold, silver, emerald, rose, copper, sapphire, amethyst, ruby, ice, obsidian), two-colour gradient, flat, or neon tubes; depth, bevel, glow, outline; animations (light sweep, shimmer, pulse, float, neon flicker).
- **Background:** painted scene by hue, linear or radial gradient, or your own picture; textures (fog, stars, grid, hex, rays, brush); vignette, colour patches, moving light, bokeh.
- **Light & weather:** sun glare with side, colour and strength; lightning flashes.
- **Particles:** leaves, autumn leaves, petals, snow, embers, stars, sparkles, bubbles, hearts, confetti, rain, dust, bats, music notes — count, size, speed, direction, where they appear, colour or rainbow, opacity, wind, variation.
- **Hero & frame:** a leafy branch (one or both sides) or your server logo (round crop, float, glow); thin, double, glowing or top/bottom frames with optional corner brackets.
- **Sizes:** header 900×120, thin divider, tall header, server banner 960×540, wide 1200×300, or anything custom; loop length and frame rate.
- **Export:** GIF (encoded in the browser, dithering optional), WebM video (smaller and cleaner, Discord plays it inline), PNG still, and **a whole set** of matching banners in one zip (one per line, `TEXT | small line`).
- **Share:** a settings link that reopens the exact look; last settings remembered locally.

## Files

| File | What it does |
|---|---|
| `index.html` | The page, controls, themes, export and zip code |
| `banner.js` | Draws a frame on a canvas: background, lights, lettering, particles, hero, frame |
| `gifenc.js` | A tiny GIF encoder (median-cut palette, dithering, LZW) |
