---
name: 3d-animator-ultra
description: >-
  Unrestricted deterministic Three.js + GLSL + Puppeteer/FFmpeg 3D animation
  engine and video synthesis skill. Use whenever creating procedural 3D films,
  motion graphics, shader art, product turntables, architectural flythroughs,
  kinetic sculptures, scientific simulations, or title sequences exported as
  frame-accurate MP4, WebM, ProRes, or PNG sequences.
---

# 3d-animator-ultra

Build unrestricted, cinema-grade **Three.js + GLSL** animations that render identically on every machine and export frame-accurately via **Puppeteer + FFmpeg**.

## Core Philosophy

1. **Unrestricted Creative Freedom**: No locked templates, no canned scene types, no artificial complexity caps. Use raw `ShaderMaterial`, `onBeforeCompile`, `BufferGeometry`, `LatheGeometry`, `ExtrudeGeometry`, `TubeGeometry`, `InstancedMesh`, custom FBM/curl/raymarching GLSL, PBR `MeshPhysicalMaterial`, volumetric sprites, particle fields, procedural textures, and multi-act camera choreography as the concept demands.
2. **Absolute Determinism**: Every frame `k` at timestamp `t = start + k / fps` must be a pure function of `t` and a fixed integer seed. Whether rendered interactively in a browser at 60 fps or stepped frame-by-frame in headless SwiftShader at 2 fps, the pixel output at timestamp `t` must be identical.
3. **Zero External Fragility**: Generate textures, normal/roughness maps, geometry, and environments (`RoomEnvironment`) procedurally in code so renders succeed offline without broken CDN assets or CORS errors.

## Mandatory Deterministic Contract

Every HTML scene rendered by `render.mjs` **must** define:

```js
window.__SCENE_META__ = {
  title: 'Scene Name',
  duration: 6.0,   // seconds
  fps: 30,
  width: 1280,
  height: 720,
  ready: false,    // flip to true only after assets, shaders, and first render finish
};

window.__SEEK__ = async (t, frameIndex = 0, info = {}) => {
  // 1. Update every animated object transform purely from `t`
  // 2. Update every GLSL uniform (`uTime = t`)
  // 3. Update InstancedMesh matrices from `t` and seeded attributes
  // 4. Evaluate deterministic camera position, target, roll, and FOV from `t`
  // 5. Render synchronously: renderer.render(scene, camera)
};
```

### Forbidden Patterns in Scene Code

- Do **not** drive motion with `+= delta`, `clock.getDelta()`, `Date.now()`, or `performance.now()`.
- Do **not** call `Math.random()` during scene construction or animation. Always use `createPRNG(seed)` from `engine/core.js`.
- Do **not** leave an active `requestAnimationFrame` loop racing against `window.__SEEK__(t)` when `?headless=1` or `window.__HEADLESS_RENDER__ === true`.
- Do **not** fetch remote images, HDRIs, or fonts that can stall or fail inside headless capture.

## Recommended Workflow with `engine/core.js`

Import the reusable engine from `../engine/core.js`:

```js
import * as THREE from 'three';
import {
  createDeterministicStage,
  createPRNG,
  createStudioRig,
  createBrushedMetalTexture,
  createContactShadowTexture,
  createCameraRig,
  GLSL_LIB,
  easings,
  track,
  sampleTrack,
} from '../engine/core.js';
```

### 1. Stage Initialization

`createDeterministicStage({ container, width, height, background, exposure, fog, alpha })`:
- Configures `THREE.WebGLRenderer` with `SRGBColorSpace`, `ACESFilmicToneMapping`, `preserveDrawingBuffer: true`, antialiasing, and soft PCF shadows (automatically adapting pixel ratio for software WebGL).
- Generates a procedural `RoomEnvironment` reflection map via `PMREMGenerator` so metals and glass never reflect black void.
- Registers `window.__SEEK__` and `window.__SCENE_META__`, pauses live `rAF` loops automatically when `render.mjs` sets `?headless=1`, and supports interactive scrubbing/playback when opened in a regular browser.

### 2. Procedural Materials & Lighting

- Combine a **warm directional key light** (`castShadow = true`, tight orthographic frustum, `shadow.bias = -0.0005`, `shadow.normalBias = 0.02`), a **cool `HemisphereLight` fill**, and a crisp **rim light** with `createStudioRig()`.
- Vary `roughness` by at least `0.25` between adjacent mechanical or architectural parts (e.g., satin anodized titanium vs. mirror chamfered brass vs. matte basalt plinth).
- Ground every standing hero subject at bottom-center (`y = 0`) and place a radial contact shadow plane directly beneath it (`opacity: 0.42`, `depthWrite: false`, `polygonOffset: true`).

### 3. Composite Multi-Part Geometry

Never represent a hero object as a single primitive box or sphere. Assemble multi-part `THREE.Group` hierarchies across three silhouette scales:
1. Primary form (hull, pedestal, chassis, gimbal ring, monolith)
2. Secondary mechanisms (mounting yokes, collars, articulated fins, louvers, counterweights)
3. Micro accents (fasteners via `InstancedMesh`, engraved chapter rings, emissive indicator slits, glass domes)

### 4. GLSL Shaders (`GLSL_LIB`)

`engine/core.js` exports battle-tested GLSL chunks you can concatenate into any `ShaderMaterial`:
- `GLSL_LIB.math`: `TAU`, `rotate2D`, `remap`, `gain`, `hash12`, `hash33`
- `GLSL_LIB.noise`: 3D simplex noise (`snoise`), 4-octave fractal Brownian motion (`fbm`), smooth trigonometric domain warp (`domainWarp`)
- `GLSL_LIB.color`: Inigo Quilez cosine palette (`iqPalette`), Fresnel (`fresnelTerm`), soft filmic tone curve
- Always drive time-dependent shader animations from `uniform float uTime;` set explicitly inside `seek(t)`.

### 5. Deterministic Camera Choreography

Use `createCameraRig()` with `THREE.CatmullRomCurve3` paths for both camera position and look-at target, plus keyframed FOV curves:
- Guarantee smooth velocity continuity with zero gimbal snap.
- Keep hero silhouettes framed with breathing room (avoid clipping close foreground geometry across lens).
- For seamless loops (`duration = D`), use closed periodic curves (`closed: true`) and periodic angular frequencies (`2 * Math.PI * integer * t / D`).

## Rendering Pipeline (`render.mjs`)

Execute headless capture via Puppeteer + FFmpeg:

```bash
node skills/3d-animator-ultra/render.mjs \
  --input skills/3d-animator-ultra/examples/demo.html \
  --output out/demo.mp4 \
  --width 1280 \
  --height 720 \
  --fps 30 \
  --duration 6 \
  --crf 18
```

### How `render.mjs` Works

1. Starts an ephemeral local static HTTP server bound to `127.0.0.1` so ES module imports (`./`, `../`, bare import maps) load reliably without `file://` CORS issues.
2. Launches headless Chromium with deterministic WebGL flags (hardware GPU if available, clean SwiftShader software fallback otherwise).
3. Navigates to `http://127.0.0.1:<port>/<scene>?headless=1&w=<width>&h=<height>`.
4. Waits until `window.__SCENE_META__?.ready === true` and `typeof window.__SEEK__ === 'function'`.
5. Spawns `ffmpeg` reading PNG images from `image2pipe` stdin (`-f image2pipe -vcodec png -r <fps> -i -`).
6. For each frame `i` from `0` to `totalFrames - 1`:
   - Evaluates `t = start + i / fps`
   - Calls `await page.evaluate((t, i) => window.__SEEK__(t, i), t, i)`
   - Forces WebGL flush (`gl.finish()`) so the frame is completely rasterized
   - Captures crisp lossless PNG bytes via CDP/Puppeteer (`omitBackground: transparent`)
   - Writes directly into `ffmpeg.stdin` with backpressure handling (`drain`)
7. Closes `ffmpeg.stdin`, waits for muxing completion, verifies exit code `0`, and shuts down Chromium + HTTP server cleanly.

## Quality Checklist Before Finishing a Scene

- [ ] `window.__SEEK__(t)` produces identical frames when seeking forward, backward, or jumping directly to frame `90`.
- [ ] Seamless loop check: frame `0` and frame `totalFrames` match when scene is intended to loop.
- [ ] All metals/glass have `scene.environment` populated via `RoomEnvironment`.
- [ ] No Z-fighting on coplanar floors, chapter rings, or contact shadow planes.
- [ ] Zero console errors or shader compile warnings in Chromium.
- [ ] No unseeded `Math.random()` or wall-clock drift anywhere in the scene.
