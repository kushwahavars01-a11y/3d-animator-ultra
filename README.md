<div align="center">

# ⚡ 3d-animator-ultra

### Turn Any Prompt Into Cinema-Grade 3D Video — Zero Dropped Frames. Zero Templates. 100% Deterministic.

**The unrestricted Three.js + GLSL + Puppeteer/FFmpeg procedural 3D animation skill & headless video rendering engine for AI Coding Agents (Claude Code, Cursor, Gemini CLI, Windsurf, Cline).**

</div>

Stop settling for screen-recorder stutter, toy WebGL primitives, and flaky browser captures. **`3d-animator-ultra`** transforms your AI coding agent into an autonomous 3D Technical Director & Shader Artist—generating procedural multi-part 3D geometry, custom GLSL vertex/fragment shaders, PBR studio materials, `InstancedMesh` particle simulations, and spline camera choreography exported straight to **60fps MP4, Alpha WebM, Apple ProRes 4444, or lossless PNG sequences**.

---

## 🔥 Why Developers & AI Agents Use `3d-animator-ultra`

Most browser-based 3D video tools rely on real-time wall clocks (`requestAnimationFrame`), causing dropped frames, timing drift, and GPU choke on complex shaders. **`3d-animator-ultra`** decouples rendering from real-time clock speed:

- **🎯 Frame-Accurate Mathematical Determinism:** Every frame `k` at timestamp `t = start + k / fps` is a pure function `State = f(t, SEED)`. Whether a heavy raymarched shader frame takes `4ms` on a discrete GPU or `2,000ms` in headless SwiftShader, the output is 100% bit-identical with zero frame drops.
- **🤖 Plug-and-Play AI Agent Skill (`SKILL.md`):** Drop into **Claude Code, Cursor, Gemini CLI, Windsurf, or Cline**. Enforces 3-tier procedural modeling, PBR roughness separation, closed-form analytical physics, and an automated 3-frame GPU smoke test.
- **🎨 Unrestricted GLSL & Procedural PBR Engine:** Zero external asset fragility—synthesizes brushed metal textures, contact shadows, `RoomEnvironment` IBL reflections, and `GLSL_LIB` noise/FBM/palette shaders 100% offline with zero CORS failures.
- **🎬 Studio Broadcast Codecs Out-of-the-Box:** Direct lossless PNG frame-piping into FFmpeg (`stdin` backpressure controlled)—export **H.264 / H.265**, transparent **VP9 WebM** motion overlays, **Apple ProRes 4444 (`.mov`)** alpha masters, or VFX **PNG sequences** with zero temp-file disk bloat.

---

## ⚡ 30-Second Quickstart

```bash
cd skills/3d-animator-ultra
npm install
npm run demo
```

Renders `examples/demo.html` (*Harmonic Resonator* showcase) straight to `out/demo.mp4` at `1280x720`, `30 fps`, `6 seconds` (**180 bit-exact deterministic frames**).

---

## 🤖 Prompting With AI Coding Agents

Drop `skills/3d-animator-ultra` into `.claude/skills/`, `.cursor/skills/`, or your project workspace and prompt naturally:

> *"Use `3d-animator-ultra` to create an 8-second 1080p60 mechanical cutaway animation of a twin-turbo V8 piston assembly with custom GLSL combustion shaders, 3-tier procedural geometry, and orbital spline camera choreography. Run a 3-frame smoke check first, then render `out/v8_cutaway.mp4`."*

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

## 🛠️ Requirements

- **Node.js** `18+` (ESM enabled)
- **FFmpeg** available in `PATH` (`ffmpeg -version`)
- **Chromium** (automatically installed by `puppeteer`, or pass `--executable-path`)

---

## 🎥 Production Render Recipes

```bash
# 1. Fast 3-frame GPU & GLSL shader smoke verification (runs in ~2s)
node skills/3d-animator-ultra/render.mjs \
  --input skills/3d-animator-ultra/examples/demo.html \
  --output out/_verify.mp4 \
  --frames 3

# 2. Full HD 1080p60 High-Bitrate H.264 Master
node skills/3d-animator-ultra/render.mjs \
  --input skills/3d-animator-ultra/examples/demo.html \
  --output out/resonator_1080p60.mp4 \
  --width 1920 \
  --height 1080 \
  --fps 60 \
  --duration 8 \
  --crf 16 \
  --preset slow

# 3. Transparent Alpha Motion Graphics Overlay (VP9 WebM)
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/overlay.webm \
  --codec libvpx-vp9 \
  --transparent

# 4. Broadcast Apple ProRes 4444 + Alpha Master (.mov)
node skills/3d-animator-ultra/render.mjs \
  --input my-scene.html \
  --output out/master.mov \
  --codec prores_ks \
  --transparent

# 5. Raw Lossless PNG Frame Sequence (VFX Compositing)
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
| `--preset` | `medium` | Encoder speed preset |
| `--format` | `video` | `video` (direct FFmpeg pipe) or `png` (frame sequence directory) |
| `--transparent` | `false` | Preserve alpha channel (`rgba` PNG capture + alpha pixel format) |
| `--keep-frames` | `false` | Save PNG frames alongside encoded video |
| `--serve-dir` | repository root | Static HTTP server root directory |
| `--executable-path` | auto | Optional path to local Chromium/Chrome binary |
| `--timeout` | `45000` | Page initialization timeout in milliseconds |

---

## 🧬 The Deterministic Rendering Contract

Every scene powered by `3d-animator-ultra` exposes two globals so `render.mjs` steps time with mathematical precision regardless of machine speed:

```js
window.__SCENE_META__ = {
  title: 'Harmonic Resonator',
  duration: 6.0,
  fps: 30,
  width: 1280,
  height: 720,
  ready: false, // flip to true ONLY after assets, shaders compile & t=0 renders
};

window.__SEEK__ = async (t, frameIndex = 0, info = {}) => {
  // Compute every transform, GLSL uniform (uTime = t), camera pose, and instance matrix
  // strictly as a pure function of elapsed time `t` (seconds), then call renderer.render(scene, camera).
};
```

### Golden Rules for Bit-Exact Reproducibility

1. **No Delta Accumulation:** Never use `+= delta` or `clock.getDelta()` for recorded motion—solve physics and trajectories analytically in closed form from `t`.
2. **No Unseeded Randomness:** Never call `Math.random()`—always use `createPRNG(seed)` from `engine/core.js`.
3. **No Wall-Clock Drift:** Never rely on `Date.now()` or `performance.now()`. Drive timelines via `track()`, `sampleTrack()`, `easings`, and `createCameraRig()`.

---

## 🔍 Keywords & Ecosystem

`ai-agent-skill` · `claude-code` · `cursor-skill` · `gemini-cli` · `threejs` · `webgl` · `glsl-shaders` · `procedural-3d` · `text-to-3d-animation` · `deterministic-rendering` · `headless-webgl` · `puppeteer` · `ffmpeg` · `motion-graphics` · `programmatic-video`

---

## 📄 License

 MIT
