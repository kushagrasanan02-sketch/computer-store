import { Cpu } from 'lucide-react';
import { formatInr } from '../utils/pricing';

export type AppView = 'builder' | 'saved' | 'review';

interface NavbarProps {
  activeView: AppView;
  totalInr: number;
  savedCount: number;
  completedCount: number;
  onNavigate: (view: AppView) => void;
}

export function Navbar({
  activeView,
  totalInr,
  savedCount,
  completedCount,
  onNavigate,
}: NavbarProps) {
  return (
    <header className="no-print sticky top-0 z-40 h-14 lg:h-16 border-b border-white/8 glass-panel">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => onNavigate('builder')}
          className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#448AFF]/15 text-[#448AFF] ring-1 ring-[#448AFF]/30">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#F5F7FF]">
            RigForge
          </span>
        </button>

        {/* Zone 2: Clean typographic navigation links */}
        <nav aria-label="Primary" className="flex items-center gap-5 sm:gap-7">
          <button
            type="button"
            onClick={() => onNavigate('builder')}
            className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${
              activeView === 'builder'
                ? 'text-[#F5F7FF]'
                : 'text-[#9CA3AF] hover:text-[#F5F7FF]'
            }`}
          >
            PC Builder
            {activeView === 'builder' && (
              <span
                aria-hidden="true"
                className="absolute right-0 -bottom-[17px] left-0 h-[2px] bg-[#448AFF] lg:-bottom-[21px]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('saved')}
            className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${
              activeView === 'saved'
                ? 'text-[#F5F7FF]'
                : 'text-[#9CA3AF] hover:text-[#F5F7FF]'
            }`}
          >
            My Builds
            {savedCount > 0 && (
              <span className="ml-1.5 font-mono text-xs tabular-nums text-[#9CA3AF]">
                ({savedCount})
              </span>
            )}
            {activeView === 'saved' && (
              <span
                aria-hidden="true"
                className="absolute right-0 -bottom-[17px] left-0 h-[2px] bg-[#448AFF] lg:-bottom-[21px]"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Live total + Review Build action */}
        <div className="flex shrink-0 items-center gap-3 sm:gap-5">
          <div className="hidden text-right md:block">
            <div className="font-mono text-sm font-semibold tabular-nums text-[#F5F7FF] whitespace-nowrap">
              {formatInr(totalInr)}
            </div>
            <div className="text-[11px] text-[#9CA3AF] whitespace-nowrap tabular-nums">
              {completedCount}/9 selected
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('review')}
            className={`rounded-lg px-3.5 py-2 text-xs sm:px-4 sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
              activeView === 'review'
                ? 'bg-[#F5F7FF] text-[#08090D]'
                : 'bg-[#448AFF] text-[#08090D] hover:bg-[#609BFF]'
            }`}
          >
            Review Build
          </button>
        </div>
      </div>
    </header>
  );
}
