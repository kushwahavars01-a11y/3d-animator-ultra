#!/usr/bin/env node
/**
 * 3d-animator-ultra :: render.mjs
 * Deterministic headless Chromium (Puppeteer) -> FFmpeg frame-by-frame renderer.
 *
 * Serves the scene over an ephemeral localhost HTTP server, steps exact time `t`
 * via `window.__SEEK__(t, frameIndex)`, waits for GPU/SwiftShader flush, and
 * pipes lossless PNG frames directly into FFmpeg stdin (or writes a PNG sequence).
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.glsl': 'text/plain; charset=utf-8',
  '.vert': 'text/plain; charset=utf-8',
  '.frag': 'text/plain; charset=utf-8',
  '.hdr': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.woff2': 'font/woff2',
};

function parseArgs(argv) {
  const args = {
    input: path.join(__dirname, 'examples', 'demo.html'),
    output: path.join(process.cwd(), 'out', 'render.mp4'),
    width: 1280,
    height: 720,
    fps: 30,
    duration: null,
    frames: null,
    start: 0,
    codec: 'libx264',
    crf: 18,
    preset: 'medium',
    format: 'video', // 'video' | 'png'
    transparent: false,
    keepFrames: false,
    serveDir: path.resolve(__dirname, '..', '..'),
    executablePath: undefined,
    timeout: 45000,
    pixelRatio: 1,
    qualityHelp: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`Missing value for flag ${token}`);
      return value;
    };

    switch (token) {
      case '--input':
      case '-i':
        args.input = path.resolve(next());
        break;
      case '--output':
      case '-o':
        args.output = path.resolve(next());
        break;
      case '--width':
      case '-w':
        args.width = Number.parseInt(next(), 10);
        break;
      case '--height':
      case '-h':
        args.height = Number.parseInt(next(), 10);
        break;
      case '--fps':
        args.fps = Number.parseFloat(next());
        break;
      case '--duration':
      case '-d':
        args.duration = Number.parseFloat(next());
        break;
      case '--frames':
        args.frames = Number.parseInt(next(), 10);
        break;
      case '--start':
        args.start = Number.parseFloat(next());
        break;
      case '--codec':
        args.codec = next();
        break;
      case '--crf':
        args.crf = Number.parseInt(next(), 10);
        break;
      case '--preset':
        args.preset = next();
        break;
      case '--format':
        args.format = next();
        break;
      case '--transparent':
        args.transparent = true;
        break;
      case '--keep-frames':
        args.keepFrames = true;
        break;
      case '--serve-dir':
        args.serveDir = path.resolve(next());
        break;
      case '--executable-path':
        args.executablePath = next();
        break;
      case '--timeout':
        args.timeout = Number.parseInt(next(), 10);
        break;
      case '--pixel-ratio':
        args.pixelRatio = Number.parseFloat(next());
        break;
      case '--help':
        args.qualityHelp = true;
        break;
      default:
        throw new Error(`Unknown flag: ${token}. Use --help for usage.`);
    }
  }

  return args;
}

function printHelp() {
  console.log(`
3d-animator-ultra deterministic renderer

Usage:
  node skills/3d-animator-ultra/render.mjs [options]

Options:
  -i, --input <file>          Scene HTML file (default: examples/demo.html)
  -o, --output <path>         Output video file or frame directory
  -w, --width <px>            Width (default: 1280)
  -h, --height <px>           Height (default: 720)
      --fps <num>             Frame rate (default: 30)
  -d, --duration <sec>        Duration in seconds (defaults to scene meta or 6)
      --frames <count>        Explicit frame count (overrides --duration)
      --start <sec>           Start time offset (default: 0)
      --codec <name>          FFmpeg video codec (libx264, libx265, libvpx-vp9, prores_ks)
      --crf <num>             CRF quality target (default: 18)
      --preset <name>         Encoder preset (default: medium)
      --format <video|png>    Encode video via FFmpeg pipe or dump PNG sequence
      --transparent           Capture alpha channel for WebM/ProRes/PNG
      --keep-frames           Save individual PNG frames alongside encoded video
      --serve-dir <dir>       Root directory served over HTTP
      --executable-path <bin> Custom Chromium binary path
      --timeout <ms>          Scene initialization timeout (default: 45000)
`);
}

function startStaticServer(rootDir, nodeModulesDir) {
  const safeRoot = path.resolve(rootDir);
  const fallbackModules = path.resolve(nodeModulesDir);

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        let relPath = decodeURIComponent(reqUrl.pathname);
        if (relPath === '/') relPath = '/index.html';

        let candidate = path.resolve(safeRoot, `.${relPath}`);
        if (!candidate.startsWith(safeRoot + path.sep) && candidate !== safeRoot) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        if (!fs.existsSync(candidate) && relPath.startsWith('/node_modules/')) {
          const alt = path.resolve(fallbackModules, `.${relPath.slice('/node_modules'.length)}`);
          if (alt.startsWith(fallbackModules + path.sep) && fs.existsSync(alt)) {
            candidate = alt;
          }
        }

        if (!fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
          res.writeHead(404);
          res.end(`Not Found: ${relPath}`);
          return;
        }

        const ext = path.extname(candidate).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        fs.createReadStream(candidate).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function buildFfmpegArgs(args) {
  const common = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-r', String(args.fps),
    '-i', '-',
  ];

  if (args.codec === 'libvpx-vp9') {
    return [
      ...common,
      '-c:v', 'libvpx-vp9',
      '-crf', String(args.crf),
      '-b:v', '0',
      '-pix_fmt', args.transparent ? 'yuva420p' : 'yuv420p',
      '-auto-alt-ref', '0',
      args.output,
    ];
  }

  if (args.codec === 'prores_ks') {
    return [
      ...common,
      '-c:v', 'prores_ks',
      '-profile:v', args.transparent ? '4444' : '3',
      '-vendor', 'apl0',
      '-bits_per_mb', '8000',
      '-pix_fmt', args.transparent ? 'yuva444p10le' : 'yuv422p10le',
      args.output,
    ];
  }

  if (args.codec === 'libx265') {
    return [
      ...common,
      '-c:v', 'libx265',
      '-preset', args.preset,
      '-crf', String(args.crf),
      '-pix_fmt', 'yuv420p',
      '-tag:v', 'hvc1',
      '-movflags', '+faststart',
      args.output,
    ];
  }

  return [
    ...common,
    '-c:v', args.codec,
    '-preset', args.preset,
    '-crf', String(args.crf),
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    args.output,
  ];
}

function writeWithBackpressure(stream, buffer) {
  if (stream.write(buffer)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onDrain = () => {
      stream.off('error', onError);
      resolve();
    };
    const onError = (err) => {
      stream.off('drain', onDrain);
      reject(err);
    };
    stream.once('drain', onDrain);
    stream.once('error', onError);
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.qualityHelp) {
    printHelp();
    return;
  }

  if (!fs.existsSync(args.input)) {
    throw new Error(`Input scene not found: ${args.input}`);
  }
  if (!Number.isFinite(args.width) || args.width <= 0 || !Number.isFinite(args.height) || args.height <= 0) {
    throw new Error(`Invalid dimensions: ${args.width}x${args.height}`);
  }
  if (!Number.isFinite(args.fps) || args.fps <= 0) {
    throw new Error(`Invalid FPS: ${args.fps}`);
  }

  const serveRoot = args.input.startsWith(args.serveDir + path.sep)
    ? args.serveDir
    : path.dirname(args.input);
  const relInput = path.relative(serveRoot, args.input).split(path.sep).join('/');
  const localNodeModules = path.join(__dirname, 'node_modules');

  const { server, port } = await startStaticServer(serveRoot, localNodeModules);
  const sceneUrl = `http://127.0.0.1:${port}/${relInput}?headless=1&w=${args.width}&h=${args.height}&fps=${args.fps}`;

  let browser;
  let ffmpeg;
  const startClock = Date.now();

  try {
    browser = await puppeteer.launch({
      headless: true,
      executablePath: args.executablePath,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
      ],
    });

    const page = await browser.newPage();
    await page.setViewport({
      width: args.width,
      height: args.height,
      deviceScaleFactor: args.pixelRatio,
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error(`[browser:error] ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => {
      console.error(`[page:error] ${err.message}`);
    });

    await page.evaluateOnNewDocument(() => {
      window.__HEADLESS_RENDER__ = true;
    });

    console.log(`[3d-animator-ultra] Loading ${relInput} (${args.width}x${args.height} @ ${args.fps}fps)`);
    await page.goto(sceneUrl, { waitUntil: 'domcontentloaded', timeout: args.timeout });

    await page.waitForFunction(
      () =>
        typeof window.__SEEK__ === 'function' &&
        (window.__SCENE_META__ === undefined || window.__SCENE_META__.ready !== false),
      { timeout: args.timeout },
    );

    const meta = await page.evaluate(() => window.__SCENE_META__ || {});
    const duration = args.duration ?? meta.duration ?? 6;
    const totalFrames = args.frames ?? Math.max(1, Math.round(duration * args.fps));
    const pngOnly = args.format === 'png';
    const framesDir = pngOnly ? args.output : `${args.output}.frames`;

    if (pngOnly || args.keepFrames) {
      fs.mkdirSync(framesDir, { recursive: true });
    }
    if (!pngOnly) {
      fs.mkdirSync(path.dirname(args.output), { recursive: true });
    }

    let ffmpegDone = Promise.resolve();
    if (!pngOnly) {
      const ffArgs = buildFfmpegArgs(args);
      console.log(`[3d-animator-ultra] Encoding via ffmpeg (${args.codec}, crf=${args.crf}) -> ${args.output}`);
      ffmpeg = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
      let stderrBuf = '';
      ffmpeg.stderr.on('data', (chunk) => {
        stderrBuf += chunk.toString();
      });
      ffmpegDone = new Promise((resolve, reject) => {
        ffmpeg.once('error', reject);
        ffmpeg.once('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(`ffmpeg exited with code ${code}\n${stderrBuf.slice(-1500)}`));
        });
      });
    }

    for (let i = 0; i < totalFrames; i++) {
      const t = args.start + i / args.fps;

      await page.evaluate(
        async (time, index, info) => {
          await window.__SEEK__(time, index, info);
          const canvas = document.querySelector('canvas');
          const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
          if (gl) gl.finish();
        },
        t,
        i,
        { fps: args.fps, duration, totalFrames, width: args.width, height: args.height },
      );

      const frameBuffer = await page.screenshot({
        type: 'png',
        omitBackground: args.transparent,
        encoding: 'binary',
      });

      if (pngOnly || args.keepFrames) {
        const frameFile = path.join(framesDir, `frame_${String(i).padStart(5, '0')}.png`);
        fs.writeFileSync(frameFile, frameBuffer);
      }

      if (ffmpeg) {
        await writeWithBackpressure(ffmpeg.stdin, frameBuffer);
      }

      if ((i + 1) % Math.max(1, Math.round(args.fps / 2)) === 0 || i + 1 === totalFrames) {
        const pct = (((i + 1) / totalFrames) * 100).toFixed(1);
        const elapsed = ((Date.now() - startClock) / 1000).toFixed(1);
        process.stdout.write(
          `\r[3d-animator-ultra] Frame ${i + 1}/${totalFrames} (${pct}%)  t=${t.toFixed(3)}s  elapsed=${elapsed}s`,
        );
      }
    }

    process.stdout.write('\n');

    if (ffmpeg) {
      ffmpeg.stdin.end();
      await ffmpegDone;
    }

    const totalSec = ((Date.now() - startClock) / 1000).toFixed(2);
    console.log(`[3d-animator-ultra] Done in ${totalSec}s -> ${args.output}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error(`[3d-animator-ultra] FAILED: ${err.message}`);
  process.exit(1);
});
