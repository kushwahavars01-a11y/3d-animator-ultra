import { strToU8, zipSync } from 'fflate';
import readmeRaw from '../../README.md?raw';
import skillRaw from '../../skills/3d-animator-ultra/SKILL.md?raw';
import pkgRaw from '../../skills/3d-animator-ultra/package.json?raw';
import renderRaw from '../../skills/3d-animator-ultra/render.mjs?raw';
import coreRaw from '../../skills/3d-animator-ultra/engine/core.js?raw';
import demoRaw from '../../skills/3d-animator-ultra/examples/demo.html?raw';

export interface RepoFile {
  path: string;
  folder: string;
  name: string;
  language: string;
  summary: string;
  content: string;
  bytes: number;
  lines: number;
}

function buildEntry(
  path: string,
  language: string,
  summary: string,
  content: string,
): RepoFile {
  const parts = path.split('/');
  const name = parts[parts.length - 1];
  const folder = parts.slice(0, -1).join('/') || '/';
  return {
    path,
    folder,
    name,
    language,
    summary,
    content,
    bytes: new TextEncoder().encode(content).length,
    lines: content.split('\n').length,
  };
}

export const REPO_FILES: RepoFile[] = [
  buildEntry(
    'README.md',
    'markdown',
    'Repository overview, quickstart commands, CLI flags, and deterministic contract.',
    readmeRaw,
  ),
  buildEntry(
    'skills/3d-animator-ultra/SKILL.md',
    'markdown',
    'AI agent skill definition detailing deterministic rules, GLSL helpers, and camera choreography.',
    skillRaw,
  ),
  buildEntry(
    'skills/3d-animator-ultra/package.json',
    'json',
    'ESM manifest declaring Three.js, Puppeteer, and preset render scripts.',
    pkgRaw,
  ),
  buildEntry(
    'skills/3d-animator-ultra/render.mjs',
    'javascript',
    'Headless Chromium + local HTTP server + FFmpeg image2pipe renderer with alpha support.',
    renderRaw,
  ),
  buildEntry(
    'skills/3d-animator-ultra/engine/core.js',
    'javascript',
    'Seeded PRNG, easing tracks, Catmull-Rom camera rig, RoomEnvironment PBR rig, and GLSL library.',
    coreRaw,
  ),
  buildEntry(
    'skills/3d-animator-ultra/examples/demo.html',
    'html',
    'Standalone harmonic resonator demo implementing window.__SEEK__(t) and live scrubbing.',
    demoRaw,
  ),
];

export const TOTAL_REPO_BYTES = REPO_FILES.reduce((sum, f) => sum + f.bytes, 0);
export const TOTAL_REPO_LINES = REPO_FILES.reduce((sum, f) => sum + f.lines, 0);

export function downloadSingleFile(file: RepoFile): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadRepositoryZip(): void {
  const archive: Record<string, Uint8Array> = {};
  for (const file of REPO_FILES) {
    archive[`3d-animator-ultra/${file.path}`] = strToU8(file.content);
  }
  const zipped = zipSync(archive, { level: 6 });
  const copy = new Uint8Array(zipped.byteLength);
  copy.set(zipped);
  const blob = new Blob([copy], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '3d-animator-ultra.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
