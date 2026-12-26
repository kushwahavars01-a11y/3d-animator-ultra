import { REPO_FILES } from '../data/repoFiles';

const CONTRACT_SNIPPET = `window.__SCENE_META__ = {
  title: 'Harmonic Resonator',
  duration: 6.0,
  fps: 30,
  width: 1280,
  height: 720,
  ready: true,
};

window.__SEEK__ = async (t, frameIndex, info) => {
  // Pure function of timestamp t (seconds)
  coreUniforms.uTime.value = (t / 6.0) * Math.PI * 2;
  camRig.apply(camera, (t % 6.0) / 6.0);
  renderer.render(scene, camera);
};`;

const PIPELINE_STEPS = [
  {
    index: '01',
    title: 'Loopback Static Server',
    body: 'Serves ES modules, local shaders, and node_modules imports from 127.0.0.1 to prevent file:// CORS issues.',
  },
  {
    index: '02',
    title: 'Headless WebGL Boot',
    body: 'Launches Chromium with SwiftShader fallback flags and waits until window.__SCENE_META__.ready flips true.',
  },
  {
    index: '03',
    title: 'Exact Timestamp Stepping',
    body: 'Invokes window.__SEEK__(start + i / fps) and flushes gl.finish() per frame with zero wall-clock drift.',
  },
  {
    index: '04',
    title: 'Direct FFmpeg Stdin Pipe',
    body: 'Streams lossless PNG frames straight into FFmpeg image2pipe with backpressure handling for MP4, WebM, or ProRes.',
  },
];

export function SkillGuideView() {
  const skillFile = REPO_FILES.find((f) => f.name === 'SKILL.md');

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0c10]">
      <div className="mx-auto max-w-5xl px-6 py-10 flex flex-col gap-10">
        <div className="border-b border-[#232732] pb-8">
          <p className="text-xs font-mono text-[#d49a4a]">skills/3d-animator-ultra/SKILL.md</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#eef0f6] text-balance">
            Deterministic 3D Animation Contract
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#9aa4b8]">
            Unrestricted creative freedom over Three.js geometry, custom GLSL shaders, PBR lighting,
            and camera choreography—paired with a strict pure-time rendering interface so every frame
            reproduces identically on any machine.
          </p>
        </div>

        {/* Deterministic Contract Code Block */}
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-[#eef0f6]">01. Required Scene Globals</h2>
          <p className="text-sm text-[#9aa4b8] max-w-2xl">
            Every scene HTML file exposes metadata and a pure seek function. Replace frame-delta
            accumulation and unseeded randomness with <span className="font-mono text-[#eef0f6]">createPRNG(seed)</span>{' '}
            and <span className="font-mono text-[#eef0f6]">sampleTrack()</span> from{' '}
            <span className="font-mono text-[#eef0f6]">engine/core.js</span>.
          </p>
          <pre className="rounded-xl border border-[#232732] bg-[#12141a] p-5 font-mono text-xs leading-6 text-[#d8deea] overflow-x-auto">
            {CONTRACT_SNIPPET}
          </pre>
        </section>

        {/* 4-Stage Pipeline */}
        <section className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold text-[#eef0f6]">02. Puppeteer & FFmpeg Capture Loop</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PIPELINE_STEPS.map((step) => (
              <div
                key={step.index}
                className="rounded-xl border border-[#232732] bg-[#12141a] p-5 flex flex-col gap-2"
              >
                <div className="font-mono text-xs text-[#d49a4a]">{step.index}</div>
                <h3 className="text-sm font-semibold text-[#eef0f6]">{step.title}</h3>
                <p className="text-xs leading-5 text-[#9aa4b8]">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Full raw SKILL.md reference summary */}
        <section className="flex flex-col gap-4 pt-6 border-t border-[#232732]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#eef0f6]">03. Engine Modules Included</h2>
            <span className="font-mono text-xs text-[#7a8396]">
              SKILL.md · {skillFile?.lines ?? 0} lines
            </span>
          </div>
          <div className="divide-y divide-[#202430] border-y border-[#202430] text-sm">
            {[
              ['createPRNG(seed)', 'Mulberry32 deterministic generator replacing Math.random().'],
              ['GLSL_LIB', 'Reusable 3D simplex noise, 4-octave FBM, IQ cosine palettes, and Fresnel chunks.'],
              ['createStudioRig(scene)', 'Warm directional key light, cool HemisphereLight fill, rim light, and soft PCF shadows.'],
              ['createBrushedMetalTexture()', 'Procedural linear-space bump/roughness canvas texture for metallic realism.'],
              ['createCameraRig()', 'Catmull-Rom closed or open spline curves for zero-snap position, target, and FOV moves.'],
              ['createDeterministicStage()', 'Sets up SRGBColorSpace, ACESFilmicToneMapping, RoomEnvironment, and window.__SEEK__.'],
            ].map(([name, desc]) => (
              <div key={name} className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-6">
                <span className="font-mono text-xs font-medium text-[#d49a4a] sm:w-64 shrink-0">
                  {name}
                </span>
                <span className="text-xs text-[#a2abbe]">{desc}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
