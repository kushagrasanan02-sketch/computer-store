import { useState } from 'react';
import { Check, Cpu } from 'lucide-react';
import type { HardwareProduct, ProductCompatibilityResult } from '../types/hardware';
import { formatInr } from '../utils/pricing';
import { CompatibilityBadge } from './CompatibilityAlert';

interface ComponentCardProps {
  product: HardwareProduct;
  isSelected: boolean;
  compatibility: ProductCompatibilityResult;
  onSelect: (product: HardwareProduct) => void;
}

export function ComponentCard({
  product,
  isSelected,
  compatibility,
  onSelect,
}: ComponentCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <article
      className={`group relative rounded-xl border p-3.5 transition-colors duration-150 ${
        isSelected
          ? 'border-[#448AFF]/70 bg-[#191C26]'
          : compatibility.status === 'incompatible'
            ? 'border-rose-500/20 bg-[#11131A]/75 hover:border-rose-500/40'
            : 'border-white/8 bg-[#11131A] hover:border-white/20 hover:bg-[#191C26]/70'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-3.5">
        {/* Uniform dark studio thumbnail with resilient fallback */}
        <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-lg border border-white/8 bg-[#08090D] sm:h-20 sm:w-24">
          {!imgError ? (
            <img
              src={product.image}
              alt={`${product.brand} ${product.model}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover opacity-90 transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#191C26] to-[#08090D] text-[#9CA3AF]">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Product details */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9CA3AF]">
                <span>{product.brand}</span>
                {product.highlight && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate text-[#8B5CF6]">{product.highlight}</span>
                  </>
                )}
              </div>
              <h3 className="mt-0.5 text-sm font-semibold text-[#F5F7FF] sm:truncate">
                {product.model}
              </h3>
            </div>

            <div className="shrink-0 text-right">
              <div className="font-mono text-sm font-semibold tabular-nums text-[#F5F7FF]">
                {formatInr(product.priceInr)}
              </div>
            </div>
          </div>

          <p className="mt-1 text-xs leading-snug text-[#9CA3AF]">{product.shortSpec}</p>

          <div className="mt-3 flex items-center justify-between gap-3 sm:mt-2.5">
            <CompatibilityBadge status={compatibility.status} compact />

            <button
              type="button"
              onClick={() => onSelect(product)}
              aria-pressed={isSelected}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md px-4 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-8 sm:px-3 sm:font-medium ${
                isSelected
                  ? 'bg-[#448AFF]/15 text-[#448AFF] ring-1 ring-[#448AFF]/40'
                  : 'bg-[#F5F7FF] text-[#08090D] hover:bg-[#448AFF]'
              }`}
            >
              {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isSelected ? 'Selected' : 'Select'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compatibility explanation when verify or incompatible */}
      {compatibility.reasons.length > 0 && (
        <div
          className={`mt-3 rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed ${
            compatibility.status === 'incompatible'
              ? 'border-rose-500/20 bg-rose-500/8 text-rose-200'
              : 'border-amber-400/20 bg-amber-400/8 text-amber-100'
          }`}
        >
          {compatibility.reasons[0]}
        </div>
      )}
    </article>
  );
}
