import { ASSEMBLY_STAGES } from '../data/assemblyStages';

interface ChapterRailProps {
  activeStageIndex: number;
  progressFillRef: React.RefObject<HTMLDivElement | null>;
  onSelectStage: (index: number) => void;
}

/**
 * Minimal vertical edge chapter indicator inspired by the reference video's
 * right-edge hairline scroll rail. Progress fill updates smoothly via GPU
 * scaleY transform at 144Hz without React re-renders.
 */
export function ChapterRail({
  activeStageIndex,
  progressFillRef,
  onSelectStage,
}: ChapterRailProps) {
  return (
    <nav
      aria-label="Scroll assembly chapters"
      className="no-print pointer-events-none fixed top-1/2 right-3 z-30 hidden -translate-y-1/2 flex-col items-end xl:flex 2xl:right-5"
    >
      <div className="pointer-events-auto relative flex flex-col items-center gap-3.5 py-2">
        {/* Background hairline track */}
        <div
          aria-hidden="true"
          className="absolute top-2 bottom-2 left-1/2 w-[1px] -translate-x-1/2 bg-white/15"
        />
        {/* 144Hz GPU-driven electric blue fill */}
        <div
          ref={progressFillRef}
          aria-hidden="true"
          className="absolute top-2 bottom-2 left-1/2 w-[1.5px] -translate-x-1/2 origin-top bg-gradient-to-b from-[#448AFF] to-[#8B5CF6] will-change-transform"
          style={{ transform: 'translateX(-50%) scaleY(0)' }}
        />

        {ASSEMBLY_STAGES.map((stage, idx) => {
          const isActive = idx === activeStageIndex;
          const isPast = idx < activeStageIndex;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onSelectStage(idx)}
              aria-label={`Jump to stage ${stage.stageNumber}: ${stage.title}`}
              aria-current={isActive ? 'step' : undefined}
              className="group relative flex h-4 w-4 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {/* Hover / active label floating left of node */}
              <span
                className={`pointer-events-none absolute right-6 whitespace-nowrap text-[11px] font-medium tracking-wide transition-all duration-150 ${
                  isActive
                    ? 'translate-x-0 text-[#F5F7FF] opacity-0 group-hover:opacity-100'
                    : 'translate-x-1 text-[#9CA3AF] opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                }`}
              >
                {String(stage.stageNumber).padStart(2, '0')} · {stage.shortLabel}
              </span>

              {/* Outer ring for active node */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute h-4 w-4 rounded-full border border-[#448AFF]/70 bg-[#448AFF]/20"
                />
              )}

              {/* Crisp center dot */}
              <span
                aria-hidden="true"
                className={`relative rounded-full transition-all duration-150 ${
                  isActive
                    ? 'h-2 w-2 bg-[#F5F7FF] shadow-[0_0_8px_rgba(68,138,255,0.9)]'
                    : isPast
                      ? 'h-1.5 w-1.5 bg-[#448AFF]/85'
                      : 'h-1.5 w-1.5 bg-white/30 group-hover:bg-white/75'
                }`}
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
