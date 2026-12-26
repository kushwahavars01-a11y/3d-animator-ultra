export type RenderCodec = 'libx264' | 'libx265' | 'libvpx-vp9' | 'prores_ks';
export type RenderFormat = 'video' | 'png';
export type RenderPreset = 'ultrafast' | 'fast' | 'medium' | 'slow' | 'veryslow';

export interface RenderConfig {
  input: string;
  output: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  start: number;
  codec: RenderCodec;
  crf: number;
  preset: RenderPreset;
  format: RenderFormat;
  transparent: boolean;
  keepFrames: boolean;
}

export const DEFAULT_RENDER_CONFIG: RenderConfig = {
  input: 'skills/3d-animator-ultra/examples/demo.html',
  output: 'out/demo.mp4',
  width: 1280,
  height: 720,
  fps: 30,
  duration: 6,
  start: 0,
  codec: 'libx264',
  crf: 18,
  preset: 'medium',
  format: 'video',
  transparent: false,
  keepFrames: false,
};

export function createPRNG(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clampTime(t: number, duration: number): number {
  if (!Number.isFinite(t) || duration <= 0) return 0;
  const wrapped = t % duration;
  return wrapped < 0 ? wrapped + duration : wrapped;
}

export function timeToFrame(t: number, fps: number, duration: number): number {
  if (fps <= 0 || duration <= 0) return 0;
  const total = Math.max(1, Math.round(duration * fps));
  const clamped = Math.max(0, Math.min(t, duration));
  return Math.min(total - 1, Math.round(clamped * fps));
}

export function frameToTime(frame: number, fps: number, duration: number): number {
  if (fps <= 0 || duration <= 0) return 0;
  const total = Math.max(1, Math.round(duration * fps));
  const idx = ((Math.round(frame) % total) + total) % total;
  return idx / fps;
}

export function getTotalFrames(duration: number, fps: number): number {
  if (!Number.isFinite(duration) || !Number.isFinite(fps) || duration <= 0 || fps <= 0) {
    return 0;
  }
  return Math.max(1, Math.round(duration * fps));
}

export function formatTimecode(t: number, fps: number): string {
  const safeT = Math.max(0, Number.isFinite(t) ? t : 0);
  const mins = Math.floor(safeT / 60);
  const secs = Math.floor(safeT % 60);
  const frames = Math.floor((safeT - Math.floor(safeT)) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function getSuggestedOutput(codec: RenderCodec, format: RenderFormat): string {
  if (format === 'png') return 'out/frames';
  if (codec === 'libvpx-vp9') return 'out/demo.webm';
  if (codec === 'prores_ks') return 'out/demo.mov';
  return 'out/demo.mp4';
}

export function buildRenderCommand(config: RenderConfig): string {
  const lines = [
    'node skills/3d-animator-ultra/render.mjs',
    `  --input ${config.input}`,
    `  --output ${config.output}`,
    `  --width ${config.width}`,
    `  --height ${config.height}`,
    `  --fps ${config.fps}`,
    `  --duration ${config.duration}`,
  ];

  if (config.start > 0) {
    lines.push(`  --start ${config.start}`);
  }

  if (config.format === 'png') {
    lines.push('  --format png');
  } else {
    lines.push(`  --codec ${config.codec}`);
    if (config.codec !== 'prores_ks') {
      lines.push(`  --crf ${config.crf}`);
    }
    if (config.codec === 'libx264' || config.codec === 'libx265') {
      lines.push(`  --preset ${config.preset}`);
    }
  }

  if (config.transparent) {
    lines.push('  --transparent');
  }
  if (config.keepFrames && config.format === 'video') {
    lines.push('  --keep-frames');
  }

  return lines.join(' \\\n');
}

export function estimateRawFrameBytes(width: number, height: number, transparent: boolean): number {
  const channels = transparent ? 4 : 3;
  return Math.max(0, Math.round(width * height * channels));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[i]}`;
}
