import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { getProductById } from '../data/products';
import type { CompatibilityFinding, CompatibilityStatus, HardwareProduct } from '../types/hardware';
import { formatInr } from '../utils/pricing';

interface CompatibilityBadgeProps {
  status: CompatibilityStatus;
  compact?: boolean;
}

export function CompatibilityBadge({ status, compact = false }: CompatibilityBadgeProps) {
  if (status === 'compatible') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Compatible' : 'Compatible'}</span>
      </span>
    );
  }
  if (status === 'verify') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Needs verification</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
      <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Incompatible</span>
    </span>
  );
}

interface CompatibilityAlertListProps {
  findings: CompatibilityFinding[];
  onApplySuggestion?: (product: HardwareProduct) => void;
  maxItems?: number;
}

export function CompatibilityAlertList({
  findings,
  onApplySuggestion,
  maxItems,
}: CompatibilityAlertListProps) {
  if (findings.length === 0) return null;
  const visible = maxItems ? findings.slice(0, maxItems) : findings;

  return (
    <div className="space-y-2.5" role="region" aria-label="Compatibility findings">
      {visible.map((finding) => {
        const isError = finding.severity === 'incompatible';
        const isVerify = finding.severity === 'verify';
        const containerTone = isError
          ? 'border-rose-500/30 bg-rose-500/8'
          : isVerify
            ? 'border-amber-400/25 bg-amber-400/7'
            : 'border-emerald-500/25 bg-emerald-500/7';
        const titleTone = isError
          ? 'text-rose-300'
          : isVerify
            ? 'text-amber-200'
            : 'text-emerald-300';

        const suggestions = (finding.suggestedProductIds ?? [])
          .map((id) => getProductById(id))
          .filter((p): p is HardwareProduct => Boolean(p));

        return (
          <div key={finding.id} className={`rounded-lg border p-3.5 ${containerTone}`}>
            <div className="flex items-start gap-2.5">
              {isError ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              ) : isVerify ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                  aria-hidden="true"
                />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className={`text-xs font-semibold ${titleTone}`}>{finding.title}</p>
                <p className="text-xs leading-relaxed text-[#D1D5DB]">{finding.message}</p>
                {onApplySuggestion && suggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5">
                    <span className="text-[11px] text-[#9CA3AF]">Compatible option:</span>
                    {suggestions.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => onApplySuggestion(alt)}
                        className="rounded-md border border-white/15 bg-[#191C26] px-2.5 py-1 text-[11px] font-medium text-[#F5F7FF] transition-colors hover:border-[#448AFF]/60 hover:text-[#448AFF] whitespace-nowrap"
                      >
                        Switch to {alt.brand} {alt.model} ({formatInr(alt.priceInr)})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
