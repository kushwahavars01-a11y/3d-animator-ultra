<div align="center">

# ⚡ 3d-animator-ultra

### Turn Any Prompt Into Cinema-Grade 3D Video. Zero Dropped Frames. Zero Limits.

**The unrestricted Three.js + GLSL + Puppeteer/FFmpeg rendering engine built for AI Coding Agents.**

[![Node.js 18+](https://shields.io)](https://nodejs.org)
[![Three.js + GLSL](https://shields.io)](https://threejs.org)
[![FFmpeg Pipe](https://shields.io)](https://ffmpeg.org)
[![License: MIT](https://shields.io)](LICENSE)

*Stop settling for toy WebGL templates, screen-recorder stutter, and lazy primitive shapes.*  
**`3d-animator-ultra`** unlocks 100% procedural 3D geometry, custom GLSL vertex/fragment shaders, physically based materials, instanced particle systems, and spline camera choreography—piped directly into lossless **MP4, Alpha WebM, Apple ProRes 4444, or PNG sequences** with mathematical, bit-reproducible precision.

</div>

---

## 🔥 Why `3d-animator-ultra`?

Most browser-based 3D capture tools rely on real-time clocks (`requestAnimationFrame`), causing dropped frames, timing drift, and GPU choke on heavy shaders. **`3d-animator-ultra` decouples rendering from real-time execution:**

- **🎯 100% Frame-Accurate Determinism:** Whether a single frame takes `4ms` or `4,000ms` to compute, every frame is locked to exact mathematical time `t = frameIndex / fps`. Zero stutter, ever.
- **🧠 Built for Autonomous AI Agents:** Drop into **Claude Code, Cursor, Gemini CLI, Windsurf, or Cline**—`SKILL.md` gives your agent strict architectural laws to generate complex, production-ready 3D scenes without hallucinating broken timing loops.
- **🎨 Unrestricted Shader & PBR Power:** Full control over custom GLSL shaders, `MeshPhysicalMaterial`, seeded PRNG (`createPRNG`), `InstancedMesh` crowds, and smooth spline camera rigs.
- **🎬 Studio Broadcast Formats Out-of-the-Box:** Stream straight to **H.264 / H.265**, transparent **VP9 WebM overlays**, **Apple ProRes 4444 (`.mov`)** masters with alpha channels, or raw **PNG sequences** with zero intermediate disk bloat.

---

## ⚡ 30-Second Quickstart

```bash
cd skills/3d-animator-ultra
npm install
npm run demo
```

> **Boom.** Renders `examples/demo.html` (*Harmonic Resonator* showcase) straight to `out/demo.mp4` at `1280x720`, `30 fps`, for `6 seconds` (**180 bit-exact deterministic frames**).

---

## 🤖 Using With AI Coding Agents

Drop the `skills/3d-animator-ultra` folder into your agent workspace (`.claude/skills/`, `.cursor/skills/`, or project root) and prompt naturally:

> *"Use `3d-animator-ultra` to build an 8-second 1080p60 cutaway animation of a twin-turbo V8 piston assembly with glowing combustion shaders and orbital spline camera motion, then render it to `out/v8_cutaway.mp4`."*

---

## 📂 Repository Architecture

```text
3d-animator-ultra/
├── README.md
└── skills/
    └── 3d-animator-ultra/
        ├── SKILL.md            # AI agent skill specification & deterministic contract
        ├── package.json        # ESM dependencies & CLI scripts
        ├── render.mjs          # Headless Chromium (Puppeteer) -> FFmpeg frame-pipe renderer
        ├── engine/
        │   └── core.js         # Deterministic Three.js + GLSL stage, seeded PRNG, splines & PBR rig
        └── examples/
            └── demo.html       # Standalone Harmonic Resonator showcase scene
```

---

## 🛠️ Prerequisites

- **Node.js** `18+` (ESM enabled)
- **FFmpeg** installed and available in `PATH` (`ffmpeg -version`)
- **Chromium** (automatically managed by `puppeteer` on `npm install`, or pass `--executable-path`)

---

## 🎥 Production Render Recipes

### 1. Cinema 1080p60 High-Bitrate Master (H.264)
```bash
node skills/3d-animator-ultra/render.mjs \
  --input skills/3d-animator-ultra/examples/demo.html \
  --output out/resonator_1080p60.mp4 \
  --width 1920 \
  --height 1080 \
  --fps 60 \
  --duration 8 \
  --crf 16 \
  --preset slow
```

### 2. Transparent Alpha Motion Graphics Overlay (VP9 WebM)
```bash
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/overlay.webm \
  --codec libvpx-vp9 \
  --transparent
```

### 3. Broadcast Apple ProRes 4444 + Alpha Master (`.mov`)
```bash
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/master.mov \
  --codec prores_ks \
  --transparent
```

### 4. Lossless Raw PNG Frame Sequence (VFX Compositing)
```bash
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/frames \
  --format png \
  --fps 24 \
  --duration 5
```

---

## ⚙️ CLI Reference (`render.mjs`)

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
| `--crf` | `18` | Constant Rate Factor (lower = higher visual quality) |
| `--preset` | `medium` | Encoder speed/compression preset |
| `--format` | `video` | `video` (direct FFmpeg pipe) or `png` (frame sequence directory) |
| `--transparent` | `false` | Preserve alpha channel (`rgba` PNG capture + alpha pixel format) |
| `--keep-frames` | `false` | Save PNG frames alongside encoded video |
| `--serve-dir` | repository root | Static HTTP server root directory |
| `--executable-path` | auto | Optional path to local Chromium/Chrome binary |
| `--timeout` | `45000` | Page initialization timeout in milliseconds |

---

## 🧬 The Deterministic Rendering Contract

Every scene powered by `3d-animator-ultra` exposes two globals so `render.mjs` can step through time with exact mathematical precision—completely independent of CPU/GPU clock speed:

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
  // strictly as a pure function of elapsed time `t` (seconds),
  // then invoke renderer.render(scene, camera).
};
```

### Golden Rules for Bit-Exact Reproducibility
1. **No Delta Accumulation:** Never accumulate `+= delta` inside `requestAnimationFrame` for recorded motion.
2. **No Unseeded Randomness:** Never call `Math.random()`—always use the seeded `createPRNG(seed)` from `engine/core.js`.
3. **No Wall-Clock Calls:** Never rely on `Date.now()` or `performance.now()`. Drive every curve via `createTimeline()`, `evaluateEasing()`, and `createCameraRig()`.

---

## 📄 License

Released under the **MIT License**. Build something unreal.
