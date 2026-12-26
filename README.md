# 3d-animator-ultra

Unrestricted **Three.js + GLSL + Puppeteer/FFmpeg** deterministic 3D animation skill and frame-accurate rendering engine.

Designed for AI coding agents and creative engineers who want full creative control over real-time WebGL scenes—procedural geometry, custom GLSL vertex/fragment shaders, physically based materials, instanced systems, and spline camera choreography—rendered to lossless video or PNG sequences with zero dropped frames and bit-reproducible timing.

## Repository Structure

```text
3d-animator-ultra/
├── README.md
└── skills/
    └── 3d-animator-ultra/
        ├── SKILL.md            # AI agent skill specification & deterministic contract
        ├── package.json        # ESM dependencies & CLI scripts
        ├── render.mjs          # Headless Chromium (Puppeteer) -> FFmpeg renderer
        ├── engine/
        │   └── core.js         # Deterministic Three.js + GLSL stage, PRNG, splines & PBR rig
        └── examples/
            └── demo.html       # Standalone harmonic resonator showcase scene
```

## Requirements

- **Node.js** 18+ (ESM enabled)
- **FFmpeg** available in `PATH` (`ffmpeg -version`)
- Chromium (automatically downloaded by `puppeteer` on install, or pass `--executable-path`)

## Quickstart

```bash
cd skills/3d-animator-ultra
npm install
npm run demo
```

The default demo command renders `examples/demo.html` to `out/demo.mp4` at `1280x720`, `30 fps`, for `6 seconds` (180 exact deterministic frames).

## Custom Render Examples

```bash
# Full HD 60 fps H.264 render with high quality CRF
node skills/3d-animator-ultra/render.mjs \
  --input skills/3d-animator-ultra/examples/demo.html \
  --output out/resonator_1080p60.mp4 \
  --width 1920 \
  --height 1080 \
  --fps 60 \
  --duration 8 \
  --crf 16 \
  --preset slow

# Transparent alpha WebM (VP9) overlay export
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/overlay.webm \
  --codec libvpx-vp9 \
  --transparent

# Apple ProRes 4444 alpha master
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/master.mov \
  --codec prores_ks \
  --transparent

# Raw PNG frame sequence only (no FFmpeg encoding)
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/frames \
  --format png \
  --fps 24 \
  --duration 5
```

## CLI Reference (`render.mjs`)

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--input`, `-i` | `examples/demo.html` | Path to HTML scene entry file |
| `--output`, `-o` | `out/render.mp4` | Output video file or PNG sequence directory |
| `--width`, `-w` | `1280` | Viewport width in pixels |
| `--height`, `-h` | `720` | Viewport height in pixels |
| `--fps` | `30` | Target frame rate |
| `--duration`, `-d` | scene meta or `6` | Duration in seconds |
| `--frames` | computed | Explicit total frame count (overrides `--duration`) |
| `--start` | `0` | Start timestamp in seconds |
| `--codec` | `libx264` | FFmpeg video codec (`libx264`, `libx265`, `libvpx-vp9`, `prores_ks`) |
| `--crf` | `18` | Constant Rate Factor (lower = higher quality) |
| `--preset` | `medium` | Encoder speed preset |
| `--format` | `video` | `video` (pipe straight to FFmpeg) or `png` (sequence directory) |
| `--transparent` | `false` | Preserve alpha channel (`rgba` PNG capture + alpha pixel format) |
| `--keep-frames` | `false` | Save PNG frames alongside encoded video |
| `--serve-dir` | repository root | Static HTTP server root directory |
| `--executable-path` | auto | Optional path to local Chromium/Chrome binary |
| `--timeout` | `45000` | Page initialization timeout in milliseconds |

## Deterministic Rendering Contract

Every scene built with `3d-animator-ultra` exposes two globals so `render.mjs` can step time with mathematical precision regardless of machine speed:

```js
window.__SCENE_META__ = {
  title: 'Harmonic Resonator',
  duration: 6,
  fps: 30,
  width: 1280,
  height: 720,
  ready: true,
};

window.__SEEK__ = (t, frameIndex, meta) => {
  // Compute every transform, shader uniform, camera pose, and instance matrix
  // as a pure function of elapsed time `t` (seconds), then call renderer.render(scene, camera).
};
```

Never accumulate `+= delta` inside `requestAnimationFrame` for recorded motion, never call unseeded `Math.random()`, and never rely on `Date.now()` or `performance.now()`. Use the seeded `createPRNG(seed)`, `createTimeline()`, `evaluateEasing()`, and `createCameraRig()` utilities in `engine/core.js`.

## License

MIT
