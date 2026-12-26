import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import {
  clampTime,
  createPRNG,
  formatTimecode,
  frameToTime,
  getTotalFrames,
  timeToFrame,
} from '../utils/timeline';

export type CameraPreset = 'spline' | 'hero' | 'top';
export type ShaderMode = 'brass' | 'cobalt' | 'spectral';

const TAU = Math.PI * 2;
const CORE_Y = 1.95;

const GLSL_NOISE = `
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
`;

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBrushedBumpTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createPRNG(77);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < size * 2; i++) {
      const y = Math.floor(rng() * size);
      const v = Math.floor(96 + rng() * 64);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.16)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(size, y + 0.5);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const SHADER_PALETTES: Record<ShaderMode, { a: THREE.Vector3; b: THREE.Vector3; d: THREE.Vector3; rim: THREE.Vector3; base: THREE.Vector3 }> = {
  brass: {
    a: new THREE.Vector3(0.46, 0.34, 0.22),
    b: new THREE.Vector3(0.42, 0.30, 0.16),
    d: new THREE.Vector3(0.02, 0.12, 0.24),
    rim: new THREE.Vector3(1.0, 0.78, 0.42),
    base: new THREE.Vector3(0.24, 0.16, 0.09),
  },
  cobalt: {
    a: new THREE.Vector3(0.26, 0.36, 0.48),
    b: new THREE.Vector3(0.28, 0.38, 0.46),
    d: new THREE.Vector3(0.28, 0.38, 0.50),
    rim: new THREE.Vector3(0.66, 0.84, 1.0),
    base: new THREE.Vector3(0.10, 0.16, 0.26),
  },
  spectral: {
    a: new THREE.Vector3(0.48, 0.38, 0.40),
    b: new THREE.Vector3(0.36, 0.28, 0.32),
    d: new THREE.Vector3(0.0, 0.33, 0.67),
    rim: new THREE.Vector3(1.0, 0.84, 0.66),
    base: new THREE.Vector3(0.18, 0.14, 0.22),
  },
};

export function ResonatorStage() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sliderRef = useRef<HTMLInputElement | null>(null);
  const readoutTimeRef = useRef<HTMLSpanElement | null>(null);
  const readoutFrameRef = useRef<HTMLSpanElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('spline');
  const [shaderMode, setShaderMode] = useState<ShaderMode>('brass');
  const [fps, setFps] = useState(30);
  const [duration, setDuration] = useState(6);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mutable simulation refs so UI updates never tear down the WebGL renderer
  const playingRef = useRef(isPlaying);
  const timeRef = useRef(0);
  const durationRef = useRef(duration);
  const fpsRef = useRef(fps);
  const presetRef = useRef<CameraPreset>(cameraPreset);
  const shaderModeRef = useRef<ShaderMode>(shaderMode);
  const requestDrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    durationRef.current = duration;
    timeRef.current = clampTime(timeRef.current, duration);
    requestDrawRef.current?.();
  }, [duration]);
  useEffect(() => {
    fpsRef.current = fps;
  }, [fps]);
  useEffect(() => {
    presetRef.current = cameraPreset;
    requestDrawRef.current?.();
  }, [cameraPreset]);
  useEffect(() => {
    shaderModeRef.current = shaderMode;
    requestDrawRef.current?.();
  }, [shaderMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL context could not be initialized.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720, false);
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0c10);
    scene.fog = new THREE.FogExp2(0x0b0c10, 0.056);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);

    // Warm/cool 3-point studio lighting rig
    const hemi = new THREE.HemisphereLight(0xb8c9e8, 0x1e1b18, 0.92);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffdfb0, 2.7);
    key.position.set(5.5, 7.5, 4.5);
    key.castShadow = !isSoftwareGl;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -6.5;
      key.shadow.camera.right = 6.5;
      key.shadow.camera.top = 6.5;
      key.shadow.camera.bottom = -6.5;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x88a8dc, 1.35);
    rim.position.set(-6, 3.5, -5.5);
    scene.add(rim);

    const warmFill = new THREE.PointLight(0xd49a4a, 2.3, 18, 1.5);
    warmFill.position.set(-3.2, 2.0, 3.6);
    scene.add(warmFill);

    const brushedBump = createBrushedBumpTexture();
    const shadowTex = createRadialShadowTexture();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    brushedBump.anisotropy = maxAniso;

    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.92,
      metalness: 0.06,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd19c53,
      roughness: 0.26,
      metalness: 0.93,
      bumpMap: brushedBump,
      bumpScale: 0.015,
    });
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x8b95a6,
      roughness: 0.34,
      metalness: 0.88,
      bumpMap: brushedBump,
      bumpScale: 0.01,
    });
    const darkAnodizedMat = new THREE.MeshStandardMaterial({
      color: 0x2a2f3a,
      roughness: 0.5,
      metalness: 0.68,
    });

    // Ground plane + radial contact shadow disc
    const floorGeo = new THREE.CircleGeometry(28, 64);
    const floor = new THREE.Mesh(floorGeo, basaltMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowGeo = new THREE.PlaneGeometry(7.2, 7.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.015;
    scene.add(shadowPlane);

    // Subtle concentric engraved floor ring
    const floorRingGeo = new THREE.RingGeometry(2.62, 2.66, 96);
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: 0x2d3340,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.022;
    scene.add(floorRing);

    // Composite multi-part hero assembly grounded at y = 0
    const hero = new THREE.Group();
    scene.add(hero);

    const baseLowerGeo = new THREE.CylinderGeometry(2.05, 2.28, 0.24, 48);
    const baseLower = new THREE.Mesh(baseLowerGeo, basaltMat);
    baseLower.position.y = 0.12;
    baseLower.castShadow = true;
    baseLower.receiveShadow = true;
    hero.add(baseLower);

    const baseCollarGeo = new THREE.CylinderGeometry(1.48, 1.62, 0.1, 48);
    const baseCollar = new THREE.Mesh(baseCollarGeo, brassMat);
    baseCollar.position.y = 0.29;
    baseCollar.receiveShadow = true;
    hero.add(baseCollar);

    const baseRimGeo = new THREE.TorusGeometry(1.5, 0.022, 12, 64);
    const baseRim = new THREE.Mesh(baseRimGeo, darkAnodizedMat);
    baseRim.rotation.x = Math.PI / 2;
    baseRim.position.y = 0.34;
    hero.add(baseRim);

    // Track created geometries for disposal
    const extraGeos: THREE.BufferGeometry[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      extraGeos.push(g);
      return g;
    };

    // Curved yoke arms rising from plinth brass sockets to outer gimbal bearing housings
    for (const side of [-1, 1]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.48, 0.22, 0),
        new THREE.Vector3(side * 1.88, 0.85, 0),
        new THREE.Vector3(side * 1.94, 1.48, 0),
        new THREE.Vector3(side * 1.76, CORE_Y, 0),
      ]);
      const arm = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(armCurve, 28, 0.068, 16, false)),
        darkAnodizedMat,
      );
      arm.castShadow = true;
      hero.add(arm);

      const socket = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.15, 0.12, 20)),
        brassMat,
      );
      socket.position.set(side * 1.48, 0.26, 0);
      hero.add(socket);

      const bearing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 20)),
        brassMat,
      );
      bearing.rotation.z = Math.PI / 2;
      bearing.position.set(side * 1.74, CORE_Y, 0);
      hero.add(bearing);

      const axle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.26, 12)),
        titaniumMat,
      );
      axle.rotation.z = Math.PI / 2;
      axle.position.set(side * 1.63, CORE_Y, 0);
      hero.add(axle);
    }

    // True nested articulated gimbal hierarchy so every trunnion pin remains seated
    const gimbals = new THREE.Group();
    gimbals.position.y = CORE_Y;
    hero.add(gimbals);

    const outerGimbal = new THREE.Group();
    gimbals.add(outerGimbal);
    const outerRingGeo = new THREE.TorusGeometry(1.52, 0.072, 24, 96);
    const outerRing = new THREE.Mesh(outerRingGeo, titaniumMat);
    outerRing.castShadow = true;
    outerGimbal.add(outerRing);

    const pinGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.30, 12);
    for (const side of [-1, 1]) {
      const pin = new THREE.Mesh(pinGeo, brassMat);
      pin.position.set(0, side * 1.37, 0);
      outerGimbal.add(pin);
    }

    const midGimbal = new THREE.Group();
    outerGimbal.add(midGimbal);
    const midRingGeo = new THREE.TorusGeometry(1.22, 0.052, 24, 84);
    const midRing = new THREE.Mesh(midRingGeo, brassMat);
    midRing.castShadow = true;
    midGimbal.add(midRing);

    const innerPinGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.30, 12));
    for (const side of [-1, 1]) {
      const pin = new THREE.Mesh(innerPinGeo, titaniumMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(side * 1.07, 0, 0);
      midGimbal.add(pin);
    }

    const innerGimbal = new THREE.Group();
    midGimbal.add(innerGimbal);
    const innerRingGeo = new THREE.TorusGeometry(0.92, 0.038, 20, 72);
    const innerRing = new THREE.Mesh(innerRingGeo, titaniumMat);
    innerRing.castShadow = true;
    innerGimbal.add(innerRing);

    // Custom GLSL displaced Fresnel resonator core with screen-space normals & specular lighting
    const coreUniforms = {
      uTime: { value: 0 },
      uPalA: { value: SHADER_PALETTES.brass.a.clone() },
      uPalB: { value: SHADER_PALETTES.brass.b.clone() },
      uPalD: { value: SHADER_PALETTES.brass.d.clone() },
      uRimColor: { value: SHADER_PALETTES.brass.rim.clone() },
      uBaseColor: { value: SHADER_PALETTES.brass.base.clone() },
    };

    const coreGeo = new THREE.IcosahedronGeometry(0.56, 5);
    const coreMat = new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vDisp;
        ${GLSL_NOISE}
        void main() {
          vec3 p = position * 2.1 + vec3(sin(uTime), cos(uTime), sin(uTime * 2.0)) * 0.42;
          float n = fbm(p);
          vDisp = n;
          vec3 displaced = position + normal * (n * 0.13);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vec4 world = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uPalA;
        uniform vec3 uPalB;
        uniform vec3 uPalD;
        uniform vec3 uRimColor;
        uniform vec3 uBaseColor;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vDisp;
        void main() {
          vec3 faceN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
          vec3 N = normalize(mix(normalize(vNormal), faceN, 0.42));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(vec3(5.5, 7.5, 4.5));
          vec3 H = normalize(L + V);
          float diff = max(dot(N, L), 0.0) * 0.72 + 0.28;
          float spec = pow(max(dot(N, H), 0.0), 36.0);
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.2);
          float phase = vDisp * 0.55 + fres * 0.28 + uTime * 0.16;
          vec3 pal = uPalA + uPalB * cos(6.28318 * (vec3(1.0, 1.0, 0.85) * phase + uPalD));
          vec3 baseCol = mix(uBaseColor, pal, 0.55 + 0.45 * clamp(vDisp + 0.5, 0.0, 1.0));
          vec3 col = baseCol * diff + uRimColor * (pow(fres, 2.8) * 0.85 + spec * 0.65);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    innerGimbal.add(coreMesh);

    // Instanced orbital harmonic nodes (seeded PRNG)
    const NODE_COUNT = 72;
    const rng = createPRNG(202604);
    const nodeGeo = new THREE.OctahedronGeometry(0.044, 0);
    const nodes = new THREE.InstancedMesh(nodeGeo, brassMat, NODE_COUNT);
    nodes.frustumCulled = false;
    const nodeSeeds = Array.from({ length: NODE_COUNT }, (_, i) => ({
      angle: (i / NODE_COUNT) * TAU,
      radius: 2.15 + rng() * 0.95,
      tilt: (rng() - 0.5) * 0.8,
      speed: i % 2 === 0 ? 1 : -1,
      height: (rng() - 0.5) * 0.52,
    }));
    scene.add(nodes);

    // Seamless closed Catmull-Rom camera spline framed with full pedestal breathing room
    const posCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 2.85, 8.2),
        new THREE.Vector3(6.0, 3.35, 5.4),
        new THREE.Vector3(7.0, 2.35, -4.1),
        new THREE.Vector3(-1.7, 3.65, -7.4),
        new THREE.Vector3(-6.8, 2.45, 2.3),
      ],
      true,
      'catmullrom',
      0.5,
    );
    const tgtCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 1.48, 0),
        new THREE.Vector3(0, 1.54, 0),
        new THREE.Vector3(0, 1.46, 0),
        new THREE.Vector3(0, 1.54, 0),
        new THREE.Vector3(0, 1.48, 0),
      ],
      true,
      'catmullrom',
      0.5,
    );

    const _dummy = new THREE.Object3D();
    const _camPos = new THREE.Vector3();
    const _camTgt = new THREE.Vector3();

    const applySceneAtTime = (t: number) => {
      const dur = durationRef.current || 6;
      const u = clampTime(t, dur) / dur;
      const theta = u * TAU;

      const pal = SHADER_PALETTES[shaderModeRef.current];
      coreUniforms.uTime.value = theta;
      coreUniforms.uPalA.value.copy(pal.a);
      coreUniforms.uPalB.value.copy(pal.b);
      coreUniforms.uPalD.value.copy(pal.d);
      coreUniforms.uRimColor.value.copy(pal.rim);
      coreUniforms.uBaseColor.value.copy(pal.base);

      outerGimbal.rotation.x = Math.sin(theta) * 0.55;
      midGimbal.rotation.y = theta;
      innerGimbal.rotation.x = -theta * 2;
      coreMesh.rotation.y = theta;

      for (let i = 0; i < NODE_COUNT; i++) {
        const s = nodeSeeds[i];
        const a = s.angle + theta * s.speed;
        _dummy.position.set(
          Math.cos(a) * s.radius,
          CORE_Y + Math.sin(a * 2 + s.angle) * s.height + s.tilt * 0.35,
          Math.sin(a) * s.radius,
        );
        _dummy.rotation.set(a, a * 0.5, 0);
        const sc = 0.72 + 0.34 * Math.sin(theta * 2 + i * 0.3);
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        nodes.setMatrixAt(i, _dummy.matrix);
      }
      nodes.instanceMatrix.needsUpdate = true;

      if (presetRef.current === 'spline') {
        posCurve.getPointAt(u, _camPos);
        tgtCurve.getPointAt(u, _camTgt);
        camera.position.copy(_camPos);
        camera.lookAt(_camTgt);
      } else if (presetRef.current === 'hero') {
        camera.position.set(0.45, 1.65, 6.8);
        camera.lookAt(0, 1.5, 0);
      } else {
        camera.position.set(0.01, 8.8, 0.9);
        camera.lookAt(0, 1.65, 0);
      }

      // Expose deterministic globals matching SKILL.md contract
      const currentFrame = timeToFrame(t, fpsRef.current, dur);
      (window as unknown as Record<string, unknown>).__SCENE_META__ = {
        title: 'Harmonic Resonator',
        duration: dur,
        fps: fpsRef.current,
        ready: true,
      };
      if (readoutTimeRef.current) {
        readoutTimeRef.current.textContent = formatTimecode(t, fpsRef.current);
      }
      if (readoutFrameRef.current) {
        const total = getTotalFrames(dur, fpsRef.current);
        readoutFrameRef.current.textContent = `${String(currentFrame).padStart(3, '0')} / ${total}`;
      }
      if (sliderRef.current) {
        sliderRef.current.value = String(clampTime(t, dur));
      }
      document.body.dataset.sceneTime = clampTime(t, dur).toFixed(3);
    };

    // Expose live __SEEK__ hook on window for testing & determinism verification
    (window as unknown as Record<string, unknown>).__SEEK__ = (t: number) => {
      timeRef.current = clampTime(t, durationRef.current);
      applySceneAtTime(timeRef.current);
      renderer.render(scene, camera);
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      applySceneAtTime(timeRef.current);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;
      if (playingRef.current) {
        timeRef.current = clampTime(timeRef.current + dt, durationRef.current);
      }
      applySceneAtTime(timeRef.current);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    requestDrawRef.current = () => {
      if (disposed) return;
      applySceneAtTime(timeRef.current);
      renderer.render(scene, camera);
    };

    // Initial deterministic frame draw
    applySceneAtTime(0);
    renderer.render(scene, camera);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      envTex.dispose();
      brushedBump.dispose();
      shadowTex.dispose();
      floorGeo.dispose();
      shadowGeo.dispose();
      floorRingGeo.dispose();
      baseLowerGeo.dispose();
      baseCollarGeo.dispose();
      baseRimGeo.dispose();
      extraGeos.forEach((g) => g.dispose());
      outerRingGeo.dispose();
      midRingGeo.dispose();
      innerRingGeo.dispose();
      pinGeo.dispose();
      coreGeo.dispose();
      nodeGeo.dispose();
      basaltMat.dispose();
      brassMat.dispose();
      titaniumMat.dispose();
      darkAnodizedMat.dispose();
      shadowMat.dispose();
      floorRingMat.dispose();
      coreMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const handleScrub = (val: string) => {
    const nextT = Number(val);
    setIsPlaying(false);
    timeRef.current = clampTime(nextT, durationRef.current);
    requestDrawRef.current?.();
  };

  const stepFrame = (deltaFrames: number) => {
    setIsPlaying(false);
    const curFrame = timeToFrame(timeRef.current, fpsRef.current, durationRef.current);
    timeRef.current = frameToTime(curFrame + deltaFrames, fpsRef.current, durationRef.current);
    requestDrawRef.current?.();
  };

  const resetTimeline = () => {
    timeRef.current = 0;
    requestDrawRef.current?.();
  };

  return (
    <div className="relative flex-1 w-full overflow-hidden bg-[#0b0c10]">
      {/* Dedicated WebGL mount container */}
      <div
        ref={mountRef}
        data-testid="three-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0c10] p-6">
          <div className="max-w-md border border-[#2a2f3d] bg-[#12141a] p-6 rounded-lg text-center">
            <h2 className="text-base font-semibold text-[#eef0f6]">WebGL Preview Unavailable</h2>
            <p className="mt-2 text-sm text-[#a2abbe]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Subtle corner title caption */}
      <div className="pointer-events-none absolute top-5 left-6 z-10 max-w-sm">
        <p className="text-xs font-medium text-[#a2abbe]">
          examples/demo.html <span aria-hidden="true">·</span> Deterministic Seek Preview
        </p>
        <h1 className="mt-1 text-lg font-semibold tracking-tight text-[#eef0f6]">
          Harmonic Resonator
        </h1>
      </div>

      {/* Collapsible unified bottom control dock (solid rgba surface, no backdrop-filter over WebGL) */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(960px,94vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-[#272c3a] bg-[#12141a]/95 px-3 py-1 text-xs font-medium text-[#b6bfd1] hover:text-[#eef0f6] hover:border-[#3c4356] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div
            role="region"
            aria-label="Timeline and scene controls"
            className="w-full rounded-xl border border-[#262b38] bg-[#12141a]/95 px-4 py-3 flex flex-col gap-3"
          >
            {/* Primary playback & deterministic scrub row */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => stepFrame(-1)}
                  aria-label="Previous frame"
                  className="p-1.5 rounded-md border border-[#2a2f3e] bg-[#181b23] text-[#c7cddb] hover:text-[#eef0f6] hover:border-[#434b61] transition-colors cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#d49a4a] text-[#0b0c10] text-xs font-semibold hover:bg-[#e2aa5b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => stepFrame(1)}
                  aria-label="Next frame"
                  className="p-1.5 rounded-md border border-[#2a2f3e] bg-[#181b23] text-[#c7cddb] hover:text-[#eef0f6] hover:border-[#434b61] transition-colors cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={resetTimeline}
                  aria-label="Reset timeline to zero"
                  className="p-1.5 rounded-md border border-[#2a2f3e] bg-[#181b23] text-[#c7cddb] hover:text-[#eef0f6] hover:border-[#434b61] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <input
                ref={sliderRef}
                type="range"
                aria-label="Seek timeline timestamp"
                min={0}
                max={duration}
                step={1 / fps}
                defaultValue={0}
                onChange={(e) => handleScrub(e.target.value)}
                className="flex-1 min-w-[120px] cursor-pointer"
              />

              <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-[#c7cddb] shrink-0">
                <span ref={readoutTimeRef} aria-label="Timecode">00:00:00</span>
                <span className="text-[#404759]" aria-hidden="true">|</span>
                <span ref={readoutFrameRef} aria-label="Frame index" className="text-[#d49a4a] w-[82px] text-right">
                  000 / {getTotalFrames(duration, fps)}
                </span>
              </div>
            </div>

            {/* Secondary camera, shader & timing controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#202430] text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#848da1] font-medium">Camera</span>
                <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#0b0c10] border border-[#232732]">
                  {([
                    ['spline', 'Spline Loop'],
                    ['hero', 'Low Hero'],
                    ['top', 'Plan View'],
                  ] as [CameraPreset, string][]).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCameraPreset(key)}
                      className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        cameraPreset === key
                          ? 'bg-[#212530] text-[#eef0f6]'
                          : 'text-[#8c95a8] hover:text-[#eef0f6]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[#848da1] font-medium">Shader</span>
                <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#0b0c10] border border-[#232732]">
                  {([
                    ['brass', 'Amber'],
                    ['cobalt', 'Cobalt'],
                    ['spectral', 'Spectral'],
                  ] as [ShaderMode, string][]).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setShaderMode(key)}
                      className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        shaderMode === key
                          ? 'bg-[#212530] text-[#eef0f6]'
                          : 'text-[#8c95a8] hover:text-[#eef0f6]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-[#848da1]">
                  <span>FPS</span>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="rounded border border-[#2a2f3e] bg-[#0b0c10] px-2 py-1 font-mono text-xs text-[#eef0f6]"
                  >
                    <option value={24}>24</option>
                    <option value={30}>30</option>
                    <option value={60}>60</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-[#848da1]">
                  <span>Duration</span>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="rounded border border-[#2a2f3e] bg-[#0b0c10] px-2 py-1 font-mono text-xs text-[#eef0f6]"
                  >
                    <option value={4}>4s</option>
                    <option value={6}>6s</option>
                    <option value={10}>10s</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
