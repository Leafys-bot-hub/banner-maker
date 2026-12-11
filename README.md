# Leaf Banner Maker

A small static website that makes animated banner GIFs for Discord: 3D metallic lettering, swaying leaves, dappled light and a sun glare. Everything runs in the browser; nothing is uploaded anywhere.

## Host it on GitHub Pages

1. Create a new repository (for example `leaf-banners`).
2. Upload these three files to it: `index.html`, `banner.js`, `gifenc.js` (and this README if you like).
3. In the repository go to **Settings → Pages**, under *Build and deployment* pick **Deploy from a branch**, choose `main` and `/ (root)`, and save.
4. After a minute your site is live at `https://YOUR-NAME.github.io/leaf-banners/`.

No build step, no dependencies. Fonts load from Google Fonts; you can also upload your own `.ttf` / `.otf` file in the page.

## Using it

- Type the text, pick a font, a metal colour (gold, silver, emerald, rose, copper, sapphire, obsidian or your own two colours), the background hue, the leaf colour, which side the leaves grow from, the sun, and the size.
- **Download GIF** renders every frame and encodes it in your browser (a 900×120, 2.4-second banner takes a few seconds).
- **WebM video** records the same animation as a video: much smaller and cleaner than a GIF, and Discord plays it inline.
- **PNG of this frame** saves a still.
- **Copy settings link** gives a URL that reopens the page with your exact settings, handy for a consistent set of banners.
- Your last settings are remembered in the browser.

## Files

| File | What it does |
|---|---|
| `index.html` | The page and its controls |
| `banner.js` | Draws the banner on a canvas (background, sun, lettering, leaves) |
| `gifenc.js` | A tiny GIF encoder (median-cut palette, dithering, LZW) |
