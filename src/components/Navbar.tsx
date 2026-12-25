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
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2.5 px-3 sm:gap-5 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => onNavigate('builder')}
          className="flex min-h-[40px] shrink-0 items-center gap-2 text-left whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 sm:gap-2.5"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#448AFF]/15 text-[#448AFF] ring-1 ring-[#448AFF]/30 sm:h-8 sm:w-8">
            <Cpu className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-[#F5F7FF] sm:text-lg">
            RigForge
          </span>
        </button>

        {/* Zone 2: Clean typographic navigation links */}
        <nav aria-label="Primary" className="flex items-center gap-3.5 sm:gap-7">
          <button
            type="button"
            onClick={() => onNavigate('builder')}
            className={`relative flex min-h-[40px] items-center text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-sm ${
              activeView === 'builder'
                ? 'text-[#F5F7FF]'
                : 'text-[#9CA3AF] hover:text-[#F5F7FF]'
            }`}
          >
            <span className="sm:hidden">Builder</span>
            <span className="hidden sm:inline">PC Builder</span>
            {activeView === 'builder' && (
              <span
                aria-hidden="true"
                className="absolute right-0 -bottom-[8px] left-0 h-[2px] bg-[#448AFF] lg:-bottom-[12px]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('saved')}
            className={`relative flex min-h-[40px] items-center text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-sm ${
              activeView === 'saved'
                ? 'text-[#F5F7FF]'
                : 'text-[#9CA3AF] hover:text-[#F5F7FF]'
            }`}
          >
            <span className="sm:hidden">Builds</span>
            <span className="hidden sm:inline">My Builds</span>
            {savedCount > 0 && (
              <span className="ml-1 font-mono text-[11px] tabular-nums text-[#9CA3AF] sm:ml-1.5 sm:text-xs">
                ({savedCount})
              </span>
            )}
            {activeView === 'saved' && (
              <span
                aria-hidden="true"
                className="absolute right-0 -bottom-[8px] left-0 h-[2px] bg-[#448AFF] lg:-bottom-[12px]"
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
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-[40px] sm:px-4 sm:py-2 sm:text-sm ${
              activeView === 'review'
                ? 'bg-[#F5F7FF] text-[#08090D]'
                : 'bg-[#448AFF] text-[#08090D] hover:bg-[#609BFF]'
            }`}
          >
            <span className="sm:hidden">Review</span>
            <span className="hidden sm:inline">Review Build</span>
          </button>
        </div>
      </div>
    </header>
  );
}
