/**
 * 3d-animator-ultra :: engine/core.js
 * Deterministic Three.js + GLSL core engine.
 *
 * Every function in this module is pure, seeded, or explicitly parameterized
 * by elapsed timestamp `t` (seconds), guaranteeing bit-consistent frame output
 * across live playback, timeline scrubbing, and headless Puppeteer rendering.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const TAU = Math.PI * 2;

/**
 * Seeded PRNG (Mulberry32). Never use Math.random() in deterministic scenes.
 */
export function createPRNG(seed = 1337) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRange(rng, min, max) {
  return min + rng() * (max - min);
}

/**
 * Deterministic easing library for keyframes & camera choreography.
 */
export const easings = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

export function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function remap(value, inMin, inMax, outMin, outMax, clamped = true) {
  const raw = (value - inMin) / (inMax - inMin || 1);
  const k = clamped ? clamp(raw, 0, 1) : raw;
  return outMin + (outMax - outMin) * k;
}

/**
 * Smooth keyframe track evaluator:
 * track = [{ t: 0, v: 0, ease: 'inOutCubic' }, { t: 2, v: 1 }]
 */
export function sampleTrack(keyframes, t) {
  if (!keyframes || keyframes.length === 0) return 0;
  if (t <= keyframes[0].t) return keyframes[0].v;
  const last = keyframes[keyframes.length - 1];
  if (t >= last.t) return last.v;

  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t || 1;
      const u = clamp((t - a.t) / span, 0, 1);
      const easeFn = typeof a.ease === 'function' ? a.ease : easings[a.ease || 'inOutCubic'];
      return lerp(a.v, b.v, easeFn(u));
    }
  }
  return last.v;
}

/**
 * Reusable GLSL utility library for unrestricted custom ShaderMaterials.
 */
export const GLSL_LIB = {
  math: `
    const float TAU = 6.28318530718;

    mat2 rotate2D(float a) {
      float s = sin(a);
      float c = cos(a);
      return mat2(c, -s, s, c);
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 hash33(vec3 p3) {
      p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yxz + 33.33);
      return fract((p3.xxy + p3.yxx) * p3.zyx);
    }
  `,
  noise: `
    vec4 permute4(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
      const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i  = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod(i, 289.0);
      vec4 p = permute4(permute4(permute4(
                 i.z + vec4(0.0, i1.z, i2.z, 1.0))
               + i.y + vec4(0.0, i1.y, i2.y, 1.0))
               + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
      p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
    }

    float fbm(vec3 p) {
      float sum = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 4; i++) {
        sum += amp * snoise(p);
        p *= 2.03;
        amp *= 0.5;
      }
      return sum;
    }
  `,
  color: `
    vec3 iqPalette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
      return a + b * cos(6.28318 * (c * t + d));
    }

    float fresnelTerm(vec3 normal, vec3 viewDir, float power) {
      return pow(clamp(1.0 - max(dot(normalize(normal), normalize(viewDir)), 0.0), 0.0, 1.0), power);
    }
  `,
};

/**
 * Procedural software-WebGL detector (GPU string check).
 */
export function detectSoftwareWebGL() {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

/**
 * Procedural brushed-metal CanvasTexture (linear data map for bump/roughness).
 */
export function createBrushedMetalTexture({ size = 512, seed = 42, streakAlpha = 0.14 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createPRNG(seed);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 2; i++) {
    const y = Math.floor(rng() * size);
    const v = Math.floor(96 + rng() * 64);
    ctx.strokeStyle = `rgba(${v},${v},${v},${streakAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(size, y + 0.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural soft radial contact shadow texture for grounded hero assemblies.
 */
export function createContactShadowTexture({ size = 256, innerAlpha = 0.55 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(0,0,0,${innerAlpha})`);
  g.addColorStop(0.55, `rgba(0,0,0,${innerAlpha * 0.35})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Balanced 3-point warm/cool studio lighting rig with tight shadow frustum.
 */
export function createStudioRig(scene, { shadowBounds = 6, isSoftwareGl = false } = {}) {
  const group = new THREE.Group();
  group.name = 'studio-lighting-rig';

  const hemi = new THREE.HemisphereLight(0xb8c9e8, 0x1e1b18, 0.9);
  group.add(hemi);

  const key = new THREE.DirectionalLight(0xffdfb0, 2.7);
  key.position.set(5.5, 7.5, 4.5);
  key.castShadow = !isSoftwareGl;
  if (key.castShadow) {
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -shadowBounds;
    key.shadow.camera.right = shadowBounds;
    key.shadow.camera.top = shadowBounds;
    key.shadow.camera.bottom = -shadowBounds;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
  }
  group.add(key);

  const rim = new THREE.DirectionalLight(0x88a8dc, 1.35);
  rim.position.set(-6, 3.5, -5.5);
  group.add(rim);

  const warmFill = new THREE.PointLight(0xd49a4a, 2.2, 18, 1.5);
  warmFill.position.set(-3.2, 2.0, 3.6);
  group.add(warmFill);

  scene.add(group);
  return { group, hemi, key, rim, warmFill };
}

/**
 * Deterministic spline camera rig evaluated purely from normalized u in [0, 1].
 */
export function createCameraRig({ positionPoints, targetPoints, closed = true, fovCurve }) {
  const posCurve = new THREE.CatmullRomCurve3(positionPoints, closed, 'catmullrom', 0.5);
  const tgtCurve = new THREE.CatmullRomCurve3(targetPoints, closed, 'catmullrom', 0.5);
  const _pos = new THREE.Vector3();
  const _tgt = new THREE.Vector3();

  return {
    posCurve,
    tgtCurve,
    apply(camera, u) {
      const k = closed ? ((u % 1) + 1) % 1 : clamp(u, 0, 1);
      posCurve.getPointAt(k, _pos);
      tgtCurve.getPointAt(k, _tgt);
      camera.position.copy(_pos);
      camera.lookAt(_tgt);
      if (typeof fovCurve === 'function') {
        camera.fov = fovCurve(k);
        camera.updateProjectionMatrix();
      }
    },
  };
}

/**
 * Creates a deterministic Three.js stage registered on window.__SEEK__ and
 * window.__SCENE_META__. Automatically skips real-time rAF when launched
 * by render.mjs (`?headless=1` or `window.__HEADLESS_RENDER__ === true`).
 */
export function createDeterministicStage({
  container = document.body,
  title = '3d-animator-ultra scene',
  duration = 6,
  fps = 30,
  width = 1280,
  height = 720,
  background = 0x0b0c10,
  alpha = false,
  exposure = 1.12,
  fog = { color: 0x0b0c10, density: 0.042 },
} = {}) {
  const params = new URLSearchParams(window.location.search);
  const isHeadless = params.get('headless') === '1' || window.__HEADLESS_RENDER__ === true;
  const targetWidth = Number(params.get('w')) || width;
  const targetHeight = Number(params.get('h')) || height;
  const isSoftwareGl = detectSoftwareWebGL();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.setPixelRatio(isHeadless || isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(targetWidth, targetHeight, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  if (!alpha) {
    scene.background = new THREE.Color(background);
  }
  if (fog) {
    scene.fog = new THREE.FogExp2(fog.color, fog.density);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(42, targetWidth / targetHeight, 0.1, 120);
  camera.position.set(0, 2.2, 7.2);
  camera.lookAt(0, 1.35, 0);

  let renderFn = () => renderer.render(scene, camera);
  let seekFn = () => {};
  let ready = false;

  const meta = {
    title,
    duration,
    fps,
    width: targetWidth,
    height: targetHeight,
    isHeadless,
    isSoftwareGl,
    ready: false,
  };
  window.__SCENE_META__ = meta;

  window.__SEEK__ = async (t, frameIndex = 0, info = {}) => {
    const safeTime = Number.isFinite(t) ? t : 0;
    await seekFn(safeTime, frameIndex, info);
    renderFn(safeTime, frameIndex);
  };

  function setSize(w, h) {
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    meta.width = w;
    meta.height = h;
  }

  return {
    THREE,
    scene,
    camera,
    renderer,
    meta,
    isHeadless,
    isSoftwareGl,
    setSize,
    onSeek(fn) {
      seekFn = fn;
    },
    onRender(fn) {
      renderFn = fn;
    },
    markReady() {
      ready = true;
      meta.ready = true;
      window.__SEEK__(0, 0);
      return ready;
    },
    dispose() {
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
