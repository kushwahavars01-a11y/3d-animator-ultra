import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRenderCommand,
  clampTime,
  createPRNG,
  DEFAULT_RENDER_CONFIG,
  estimateRawFrameBytes,
  formatBytes,
  formatTimecode,
  frameToTime,
  getSuggestedOutput,
  getTotalFrames,
  timeToFrame,
} from './timeline';

test('createPRNG produces identical sequences for the same seed', () => {
  const a = createPRNG(202604);
  const b = createPRNG(202604);
  const seqA = [a(), a(), a(), a(), a()];
  const seqB = [b(), b(), b(), b(), b()];
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((n) => n >= 0 && n < 1));
});

test('clampTime wraps negative and overflowing timestamps cleanly', () => {
  assert.equal(clampTime(6.5, 6), 0.5);
  assert.equal(clampTime(-0.5, 6), 5.5);
  assert.equal(clampTime(0, 6), 0);
  assert.equal(clampTime(Number.NaN, 6), 0);
});

test('frameToTime and timeToFrame map deterministically', () => {
  assert.equal(getTotalFrames(6, 30), 180);
  assert.equal(timeToFrame(0, 30, 6), 0);
  assert.equal(timeToFrame(3, 30, 6), 90);
  assert.equal(timeToFrame(6, 30, 6), 179);
  assert.equal(frameToTime(90, 30, 6), 3);
  assert.equal(frameToTime(180, 30, 6), 0);
});

test('formatTimecode formats MM:SS:FF with zero padding', () => {
  assert.equal(formatTimecode(0, 30), '00:00:00');
  assert.equal(formatTimecode(65.5, 30), '01:05:15');
});

test('buildRenderCommand includes expected CLI flags for video and png modes', () => {
  const videoCmd = buildRenderCommand({
    ...DEFAULT_RENDER_CONFIG,
    width: 1920,
    height: 1080,
    fps: 60,
    duration: 8,
    codec: 'libx264',
    crf: 16,
    preset: 'slow',
    keepFrames: true,
  });
  assert.match(videoCmd, /node skills\/3d-animator-ultra\/render\.mjs/);
  assert.match(videoCmd, /--width 1920/);
  assert.match(videoCmd, /--height 1080/);
  assert.match(videoCmd, /--fps 60/);
  assert.match(videoCmd, /--crf 16/);
  assert.match(videoCmd, /--preset slow/);
  assert.match(videoCmd, /--keep-frames/);

  const pngCmd = buildRenderCommand({
    ...DEFAULT_RENDER_CONFIG,
    format: 'png',
    output: getSuggestedOutput('libx264', 'png'),
    transparent: true,
  });
  assert.match(pngCmd, /--format png/);
  assert.match(pngCmd, /--transparent/);
  assert.doesNotMatch(pngCmd, /--crf/);
});

test('estimateRawFrameBytes and formatBytes calculate memory correctly', () => {
  assert.equal(estimateRawFrameBytes(1280, 720, false), 2764800);
  assert.equal(estimateRawFrameBytes(1280, 720, true), 3686400);
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024 * 1024 * 2.5), '2.5 MB');
});
