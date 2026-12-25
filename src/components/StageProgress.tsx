import { AlertTriangle, Check, XCircle } from 'lucide-react';
import { ASSEMBLY_STAGES } from '../data/assemblyStages';
import type { BuildState, CategoryId, CompatibilityStatus } from '../types/hardware';

interface StageProgressProps {
  activeStageIndex: number;
  build: BuildState;
  categoryStatus: Record<CategoryId, CompatibilityStatus>;
  onSelectStage: (index: number) => void;
  variant?: 'horizontal' | 'compact';
}

export function StageProgress({
  activeStageIndex,
  build,
  categoryStatus,
  onSelectStage,
  variant = 'horizontal',
}: StageProgressProps) {
  return (
    <div
      className={`no-scrollbar flex snap-x items-center overflow-x-auto ${
        variant === 'compact' ? 'gap-1.5' : 'gap-2 pb-1'
      }`}
      role="tablist"
      aria-label="Assembly stages"
    >
      {ASSEMBLY_STAGES.map((stage, index) => {
        const isActive = index === activeStageIndex;
        const isCategory = stage.id !== 'summary';
        const isSelected = isCategory ? Boolean(build[stage.id as CategoryId]) : false;
        const status: CompatibilityStatus = isCategory
          ? categoryStatus[stage.id as CategoryId]
          : 'compatible';

        return (
          <button
            key={stage.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectStage(index)}
            className={`group flex min-h-[38px] shrink-0 snap-start items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 lg:min-h-0 lg:px-2.5 ${
              isActive
                ? 'border-[#448AFF]/60 bg-[#448AFF]/15 text-[#F5F7FF]'
                : isSelected && status === 'incompatible'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:border-rose-400/60'
                  : isSelected && status === 'verify'
                    ? 'border-amber-400/35 bg-amber-400/10 text-amber-100 hover:border-amber-300/60'
                    : isSelected
                      ? 'border-white/10 bg-[#191C26]/90 text-[#E5E7EB] hover:border-white/25'
                      : 'border-white/8 bg-transparent text-[#9CA3AF] hover:border-white/20 hover:text-[#F5F7FF]'
            }`}
          >
            <span
              className={`font-mono text-[10px] tabular-nums ${
                isActive ? 'text-[#448AFF]' : 'text-[#9CA3AF]'
              }`}
            >
              {String(stage.stageNumber).padStart(2, '0')}
            </span>
            <span className="font-medium">{stage.shortLabel}</span>
            {isSelected && status === 'incompatible' && (
              <XCircle className="h-3 w-3 text-rose-400" aria-hidden="true" />
            )}
            {isSelected && status === 'verify' && (
              <AlertTriangle className="h-3 w-3 text-amber-300" aria-hidden="true" />
            )}
            {isSelected && status === 'compatible' && (
              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </div>
  );
}
