import { useState } from 'react';
import { Download } from 'lucide-react';
import { downloadRepositoryZip } from './data/repoFiles';
import { FileExplorer } from './components/FileExplorer';
import { RenderCliBuilder } from './components/RenderCliBuilder';
import { ResonatorStage } from './components/ResonatorStage';
import { SkillGuideView } from './components/SkillGuideView';

type ViewKey = 'preview' | 'files' | 'cli' | 'guide';

const NAV_ITEMS: { key: ViewKey; label: string }[] = [
  { key: 'preview', label: 'Preview' },
  { key: 'files', label: 'Files' },
  { key: 'cli', label: 'Render CLI' },
  { key: 'guide', label: 'Skill Guide' },
];

export default function App() {
  const [view, setView] = useState<ViewKey>('preview');

  return (
    <div className="h-screen w-full flex flex-col bg-[#0b0c10] text-[#eef0f6] overflow-hidden">
      {/* Strict 3-zone single-row header */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-4 md:gap-8 px-4 md:px-6 border-b border-[#232732] bg-[#0f1116]">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => setView('preview')}
          className="text-base font-semibold tracking-tight text-[#eef0f6] whitespace-nowrap shrink-0 cursor-pointer"
        >
          3d-animator-ultra
        </button>

        {/* Zone 2: 4 concise single-line text nav controls */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = view === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setView(item.key)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-[#eef0f6]' : 'text-[#8e97ab] hover:text-[#eef0f6]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#d49a4a]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={downloadRepositoryZip}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d49a4a] px-3.5 py-1.5 text-xs font-semibold text-[#0b0c10] hover:bg-[#e2aa5b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Zip
          </button>
        </div>
      </header>

      {/* Mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1 px-3 py-1.5 border-b border-[#232732] bg-[#0f1116] overflow-x-auto shrink-0"
      >
        {NAV_ITEMS.map((item) => {
          const active = view === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setView(item.key)}
              aria-current={active ? 'page' : undefined}
              className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#212530] text-[#eef0f6]'
                  : 'text-[#8e97ab] hover:text-[#eef0f6]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main view surface */}
      <main className="flex-1 min-h-0 flex flex-col">
        {view === 'preview' && <ResonatorStage />}
        {view === 'files' && <FileExplorer />}
        {view === 'cli' && <RenderCliBuilder />}
        {view === 'guide' && <SkillGuideView />}
      </main>
    </div>
  );
}
