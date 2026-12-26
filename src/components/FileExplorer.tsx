import { useState } from 'react';
import { Check, Copy, Download, FileCode, FileJson, FileText, FolderArchive } from 'lucide-react';
import {
  downloadRepositoryZip,
  downloadSingleFile,
  REPO_FILES,
  type RepoFile,
  TOTAL_REPO_BYTES,
  TOTAL_REPO_LINES,
} from '../data/repoFiles';
import { formatBytes } from '../utils/timeline';

function FileIcon({ language }: { language: string }) {
  if (language === 'json') return <FileJson className="w-4 h-4 shrink-0 text-[#d49a4a]" />;
  if (language === 'markdown') return <FileText className="w-4 h-4 shrink-0 text-[#9aa4b8]" />;
  return <FileCode className="w-4 h-4 shrink-0 text-[#7ea1d4]" />;
}

export function FileExplorer() {
  const [selectedPath, setSelectedPath] = useState<string>('skills/3d-animator-ultra/render.mjs');
  const [copied, setCopied] = useState(false);

  const activeFile: RepoFile =
    REPO_FILES.find((f) => f.path === selectedPath) ?? REPO_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const lines = activeFile.content.split('\n');

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#0b0c10]">
      {/* Left exact-path repository tree */}
      <aside className="w-full lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-[#232732] bg-[#101218] flex flex-col">
        <div className="px-5 py-4 border-b border-[#202430]">
          <h2 className="text-sm font-semibold text-[#eef0f6]">Repository Tree</h2>
          <p className="mt-1 text-xs text-[#848da1] font-mono tabular-nums">
            {REPO_FILES.length} files <span aria-hidden="true">·</span> {TOTAL_REPO_LINES} lines{' '}
            <span aria-hidden="true">·</span> {formatBytes(TOTAL_REPO_BYTES)}
          </p>
        </div>

        <nav aria-label="Repository files" className="flex-1 overflow-y-auto p-3 flex flex-col gap-1">
          {REPO_FILES.map((file) => {
            const active = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => {
                  setSelectedPath(file.path);
                  setCopied(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full text-left px-3 py-2.5 rounded-lg flex items-start gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1c202a] text-[#eef0f6] border border-[#323847]'
                    : 'text-[#9aa4b8] hover:bg-[#161922] hover:text-[#eef0f6] border border-transparent'
                }`}
              >
                <FileIcon language={file.language} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-mono font-medium truncate">{file.name}</div>
                  <div className="mt-0.5 text-[11px] font-mono text-[#6c758a] truncate">
                    {file.folder}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#202430]">
          <button
            type="button"
            onClick={downloadRepositoryZip}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#d49a4a] px-4 py-2 text-xs font-semibold text-[#0b0c10] hover:bg-[#e2aa5b] transition-colors cursor-pointer"
          >
            <FolderArchive className="w-4 h-4" />
            Download Repository Zip
          </button>
        </div>
      </aside>

      {/* Right file reader */}
      <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#0b0c10]">
        <header className="px-6 py-4 border-b border-[#232732] bg-[#12141a] flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-mono font-semibold text-[#eef0f6] truncate">
              {activeFile.path}
            </h3>
            <p className="mt-1 text-xs text-[#9aa4b8]">
              {activeFile.summary}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums text-[#7a8396]">
                {activeFile.lines} lines · {formatBytes(activeFile.bytes)}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2c3242] bg-[#181b23] px-3 py-1.5 text-xs font-medium text-[#d5dbe7] hover:border-[#434b61] hover:text-[#eef0f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#d49a4a]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={() => downloadSingleFile(activeFile)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2c3242] bg-[#181b23] px-3 py-1.5 text-xs font-medium text-[#d5dbe7] hover:border-[#434b61] hover:text-[#eef0f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download File
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto bg-[#0b0c10] font-mono text-[13px] leading-6">
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx} className="hover:bg-[#13161d]">
                  <td className="select-none text-right pr-4 pl-5 py-0 text-[#4f576a] tabular-nums w-14 align-top">
                    {idx + 1}
                  </td>
                  <td className="pr-6 py-0 text-[#d8deea] whitespace-pre">
                    {line || ' '}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
