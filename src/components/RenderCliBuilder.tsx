import { useMemo, useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import {
  buildRenderCommand,
  DEFAULT_RENDER_CONFIG,
  estimateRawFrameBytes,
  formatBytes,
  getSuggestedOutput,
  getTotalFrames,
  type RenderCodec,
  type RenderConfig,
  type RenderFormat,
  type RenderPreset,
} from '../utils/timeline';

const RESOLUTIONS = [
  { label: '720p HD', width: 1280, height: 720 },
  { label: '1080p Full HD', width: 1920, height: 1080 },
  { label: '1080p Vertical', width: 1080, height: 1920 },
  { label: '4K UHD', width: 3840, height: 2160 },
];

export function RenderCliBuilder() {
  const [config, setConfig] = useState<RenderConfig>(DEFAULT_RENDER_CONFIG);
  const [copied, setCopied] = useState(false);

  const command = useMemo(() => buildRenderCommand(config), [config]);
  const totalFrames = useMemo(
    () => getTotalFrames(config.duration, config.fps),
    [config.duration, config.fps],
  );
  const rawFrameSize = useMemo(
    () => estimateRawFrameBytes(config.width, config.height, config.transparent),
    [config.width, config.height, config.transparent],
  );
  const totalRawBytes = rawFrameSize * totalFrames;

  const update = <K extends keyof RenderConfig>(key: K, value: RenderConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setCopied(false);
  };

  const handleCodecChange = (codec: RenderCodec) => {
    setConfig((prev) => ({
      ...prev,
      codec,
      output: getSuggestedOutput(codec, prev.format),
    }));
    setCopied(false);
  };

  const handleFormatChange = (format: RenderFormat) => {
    setConfig((prev) => ({
      ...prev,
      format,
      output: getSuggestedOutput(prev.codec, format),
    }));
    setCopied(false);
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0c10]">
      <div className="mx-auto max-w-6xl px-6 py-10 flex flex-col gap-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#eef0f6]">
            Headless Render Command Builder
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9aa4b8]">
            Configure resolution, frame rate, codec, and transparency to generate an exact CLI command
            for <span className="font-mono text-[#eef0f6]">skills/3d-animator-ultra/render.mjs</span>.
          </p>
        </div>

        {/* Summary metrics row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-y border-[#232732] py-5">
          <div>
            <div className="text-xs text-[#848da1]">Total Frames</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#eef0f6]">
              {totalFrames}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#848da1]">Resolution</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#eef0f6]">
              {config.width}×{config.height}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#848da1]">Raw Frame Buffer</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#eef0f6]">
              {formatBytes(rawFrameSize)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#848da1]">Uncompressed Pipe</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#d49a4a]">
              {formatBytes(totalRawBytes)}
            </div>
          </div>
        </div>

        {/* Main builder grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col gap-6 rounded-xl border border-[#232732] bg-[#12141a] p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                Input HTML Scene
                <input
                  type="text"
                  value={config.input}
                  onChange={(e) => update('input', e.target.value)}
                  className="rounded-md border border-[#2c3242] bg-[#0b0c10] px-3 py-2 font-mono text-xs text-[#eef0f6] focus:border-[#d49a4a] focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                Output Target
                <input
                  type="text"
                  value={config.output}
                  onChange={(e) => update('output', e.target.value)}
                  className="rounded-md border border-[#2c3242] bg-[#0b0c10] px-3 py-2 font-mono text-xs text-[#eef0f6] focus:border-[#d49a4a] focus:outline-none"
                />
              </label>
            </div>

            <div>
              <div className="text-xs font-medium text-[#a2abbe] mb-2">Resolution Preset</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RESOLUTIONS.map((res) => {
                  const active = config.width === res.width && config.height === res.height;
                  return (
                    <button
                      key={res.label}
                      type="button"
                      onClick={() => {
                        setConfig((prev) => ({ ...prev, width: res.width, height: res.height }));
                        setCopied(false);
                      }}
                      className={`rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#d49a4a] bg-[#1c1a16] text-[#eef0f6]'
                          : 'border-[#272c3a] bg-[#0b0c10] text-[#9aa4b8] hover:border-[#3c4356]'
                      }`}
                    >
                      <div className="text-xs font-medium">{res.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#7a8396]">
                        {res.width}×{res.height}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                Frame Rate (FPS)
                <select
                  value={config.fps}
                  onChange={(e) => update('fps', Number(e.target.value))}
                  className="rounded-md border border-[#2c3242] bg-[#0b0c10] px-3 py-2 font-mono text-xs text-[#eef0f6]"
                >
                  <option value={24}>24 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={60}>60 fps</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                Duration (seconds)
                <input
                  type="number"
                  min={1}
                  max={300}
                  step={1}
                  value={config.duration}
                  onChange={(e) => update('duration', Math.max(1, Number(e.target.value) || 1))}
                  className="rounded-md border border-[#2c3242] bg-[#0b0c10] px-3 py-2 font-mono text-xs tabular-nums text-[#eef0f6]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                Output Format
                <select
                  value={config.format}
                  onChange={(e) => handleFormatChange(e.target.value as RenderFormat)}
                  className="rounded-md border border-[#2c3242] bg-[#0b0c10] px-3 py-2 font-mono text-xs text-[#eef0f6]"
                >
                  <option value="video">Video (FFmpeg Pipe)</option>
                  <option value="png">PNG Sequence</option>
                </select>
              </label>
            </div>

            {config.format === 'video' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#202430]">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                  Video Codec
                  <select
                    value={config.codec}
                    onChange={(e) => handleCodecChange(e.target.value as RenderCodec)}
                    className="rounded-md border border-[#2c3242] bg-[#0b0c10] px-3 py-2 font-mono text-xs text-[#eef0f6]"
                  >
                    <option value="libx264">H.264 (libx264)</option>
                    <option value="libx265">H.265 (libx265)</option>
                    <option value="libvpx-vp9">VP9 WebM (libvpx-vp9)</option>
                    <option value="prores_ks">ProRes 422/4444</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                  CRF Quality ({config.crf})
                  <input
                    type="range"
                    min={10}
                    max={30}
                    step={1}
                    disabled={config.codec === 'prores_ks'}
                    value={config.crf}
                    onChange={(e) => update('crf', Number(e.target.value))}
                    className="mt-2"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-medium text-[#a2abbe]">
                  Encoder Preset
                  <select
                    disabled={config.codec !== 'libx264' && config.codec !== 'libx265'}
                    value={config.preset}
                    onChange={(e) => update('preset', e.target.value as RenderPreset)}
                    className="rounded-md border border-[#2c3242] bg-[#0b0c10] px-3 py-2 font-mono text-xs text-[#eef0f6] disabled:opacity-45"
                  >
                    <option value="ultrafast">ultrafast</option>
                    <option value="fast">fast</option>
                    <option value="medium">medium</option>
                    <option value="slow">slow</option>
                    <option value="veryslow">veryslow</option>
                  </select>
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-[#202430] text-xs text-[#c7cddb]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.transparent}
                  onChange={(e) => update('transparent', e.target.checked)}
                  className="accent-[#d49a4a]"
                />
                Preserve Alpha Channel (--transparent)
              </label>
              {config.format === 'video' && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.keepFrames}
                    onChange={(e) => update('keepFrames', e.target.checked)}
                    className="accent-[#d49a4a]"
                  />
                  Keep PNG Frames (--keep-frames)
                </label>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-xl border border-[#232732] bg-[#12141a] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#202430]">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#c7cddb]">
                  <Terminal className="w-3.5 h-3.5 text-[#d49a4a]" />
                  Generated Command
                </div>
                <button
                  type="button"
                  onClick={copyCommand}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#2c3242] bg-[#181b23] px-2.5 py-1 text-xs font-medium text-[#d5dbe7] hover:border-[#434b61] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#d49a4a]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre
                data-testid="generated-cli-command"
                className="p-5 font-mono text-xs leading-6 text-[#d8deea] overflow-x-auto bg-[#0b0c10]"
              >
                {command}
              </pre>
            </div>

            <div className="rounded-xl border border-[#232732] bg-[#12141a] p-5 text-xs text-[#9aa4b8] leading-6">
              <h2 className="text-sm font-semibold text-[#eef0f6] mb-2">Pipeline Notes</h2>
              <p>
                <span className="font-mono text-[#eef0f6]">render.mjs</span> starts a loopback HTTP server
                automatically so ES modules resolve without CORS errors. Frames are captured synchronously
                after <span className="font-mono text-[#eef0f6]">window.__SEEK__(t)</span> and{' '}
                <span className="font-mono text-[#eef0f6]">gl.finish()</span>, then streamed directly to FFmpeg
                over stdin with backpressure handling.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
