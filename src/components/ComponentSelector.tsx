import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { ASSEMBLY_STAGES, CATEGORY_LABELS } from '../data/assemblyStages';
import { CATEGORY_FILTERS, PRODUCTS_BY_CATEGORY } from '../data/products';
import type {
  AssemblyStageConfig,
  BuildState,
  CategoryId,
  FullBuildCompatibility,
  HardwareProduct,
} from '../types/hardware';
import { evaluateProductCompatibility } from '../utils/compatibility';
import { formatInr } from '../utils/pricing';
import { CompatibilityAlertList } from './CompatibilityAlert';
import { ComponentCard } from './ComponentCard';

interface ComponentSelectorProps {
  stage: AssemblyStageConfig;
  stageIndex: number;
  build: BuildState;
  compatibility: FullBuildCompatibility;
  onSelectProduct: (product: HardwareProduct) => void;
  onUpdateQuantity: (category: CategoryId, quantity: number) => void;
  onRemoveProduct: (category: CategoryId) => void;
  onPrevious: () => void;
  onNext: () => void;
  onOpenReview: () => void;
}

function matchesFilter(product: HardwareProduct, key: string, value: string): boolean {
  if (value === 'all') return true;
  switch (product.category) {
    case 'cabinet':
      if (key === 'formFactor') return product.specs.formFactors.includes(value as never);
      if (key === 'color') return product.specs.color === value;
      return true;
    case 'motherboard':
      if (key === 'socket') return product.specs.socket === value;
      if (key === 'ramGeneration') return product.specs.ramGeneration === value;
      if (key === 'formFactor') return product.specs.formFactor === value;
      return true;
    case 'cpu':
      if (key === 'brand') return product.brand === value;
      if (key === 'socket') return product.specs.socket === value;
      return true;
    case 'storage':
      if (key === 'type') return product.specs.type === value;
      if (key === 'capacity') return String(product.specs.capacityGb) === value;
      return true;
    case 'ram':
      if (key === 'generation') return product.specs.generation === value;
      if (key === 'rgb') return String(product.specs.rgb) === value;
      return true;
    case 'cooler':
      if (key === 'type') return product.specs.type === value;
      if (key === 'rgb') return String(product.specs.rgb) === value;
      return true;
    case 'psu':
      if (key === 'formFactor') return product.specs.formFactor === value;
      if (key === 'efficiency') return product.specs.efficiencyRating === value;
      return true;
    case 'gpu':
      if (key === 'vendor') return product.specs.chipsetVendor === value;
      if (key === 'vram') return String(product.specs.vramGb) === value;
      return true;
    case 'fans':
      if (key === 'sizeMm') return String(product.specs.sizeMm) === value;
      if (key === 'rgb') return String(product.specs.rgb) === value;
      return true;
  }
}

export function ComponentSelector({
  stage,
  stageIndex,
  build,
  compatibility,
  onSelectProduct,
  onUpdateQuantity,
  onRemoveProduct,
  onPrevious,
  onNext,
  onOpenReview,
}: ComponentSelectorProps) {
  const isSummaryStep = stage.id === 'summary';
  const category = stage.id as CategoryId;

  const [query, setQuery] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [hideIncompatible, setHideIncompatible] = useState(false);

  // Reset search & category filters when stepping between hardware categories
  useEffect(() => {
    setQuery('');
    setFilterValues({});
  }, [stage.id]);

  const filterConfigs = isSummaryStep ? [] : CATEGORY_FILTERS[category];
  const selectedEntry = isSummaryStep ? undefined : build[category];

  const categoryFindings = useMemo(() => {
    if (isSummaryStep) return compatibility.findings;
    return compatibility.findings.filter((f) => f.categories.includes(category));
  }, [category, compatibility.findings, isSummaryStep]);

  const evaluatedProducts = useMemo(() => {
    if (isSummaryStep) return [];
    const list = PRODUCTS_BY_CATEGORY[category];
    const normalized = query.trim().toLowerCase();

    return list
      .map((product) => ({
        product,
        compat: evaluateProductCompatibility(
          product,
          build,
          build[category]?.product.id === product.id ? build[category]!.quantity : 1,
        ),
      }))
      .filter(({ product, compat }) => {
        if (hideIncompatible && compat.status === 'incompatible') return false;
        if (normalized) {
          const hay = `${product.brand} ${product.model} ${product.shortSpec}`.toLowerCase();
          if (!hay.includes(normalized)) return false;
        }
        for (const [key, val] of Object.entries(filterValues)) {
          if (!matchesFilter(product, key, val)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Put selected first? No, keep compatible options near the top for clarity
        const rank = { compatible: 0, verify: 1, incompatible: 2 };
        return rank[a.compat.status] - rank[b.compat.status];
      });
  }, [build, category, filterValues, hideIncompatible, isSummaryStep, query]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    hideIncompatible ||
    Object.values(filterValues).some((v) => v && v !== 'all');

  const clearFilters = () => {
    setQuery('');
    setFilterValues({});
    setHideIncompatible(false);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Step header */}
      <div className="border-b border-white/8 px-4 pt-5 pb-4 sm:px-6">
        <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
          <span className="font-mono tabular-nums text-[#448AFF]">
            Step {String(stage.stageNumber).padStart(2, '0')} of {ASSEMBLY_STAGES.length}
          </span>
          <span>{stage.optional ? 'Optional component' : isSummaryStep ? 'Final step' : 'Core component'}</span>
        </div>
        <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#F5F7FF]">
          {stage.title}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-[#9CA3AF]">{stage.description}</p>

        {/* Progress hairline */}
        <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full bg-gradient-to-r from-[#448AFF] to-[#8B5CF6] transition-all duration-300"
            style={{ width: `${(stage.stageNumber / ASSEMBLY_STAGES.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Main scrollable content area */}
      <div className="rig-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
        {isSummaryStep ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#448AFF]/30 bg-[#191C26] p-5">
              <h2 className="font-display text-xl font-semibold text-[#F5F7FF]">
                Your Gaming Rig Is Ready.
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#9CA3AF]">
                Review your complete hardware specification list, verify power headroom, save your
                build locally, or generate an itemized quote summary.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/8 pt-4">
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Estimated Peak Load</div>
                  <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F5F7FF]">
                    ~{compatibility.estimatedWattage}W
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Recommended PSU</div>
                  <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F5F7FF]">
                    {compatibility.recommendedPsuWatts}W+
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenReview}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#448AFF] px-4 py-2.5 text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#609BFF]"
              >
                <span>Open Full Build Review</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <CompatibilityAlertList
              findings={compatibility.findings}
              onApplySuggestion={onSelectProduct}
            />
          </div>
        ) : (
          <>
            {/* Active selection card with quantity & remove */}
            {selectedEntry && (
              <div className="rounded-xl border border-[#448AFF]/35 bg-[#191C26]/90 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#448AFF]">
                      Current {CATEGORY_LABELS[category]}
                    </div>
                    <div className="mt-0.5 truncate text-sm font-semibold text-[#F5F7FF]">
                      {selectedEntry.product.brand} {selectedEntry.product.model}
                    </div>
                    <div className="mt-0.5 font-mono text-xs tabular-nums text-[#9CA3AF]">
                      {formatInr(selectedEntry.product.priceInr * selectedEntry.quantity)} ·
                      Illustrative price
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveProduct(category)}
                    aria-label={`Remove ${CATEGORY_LABELS[category]}`}
                    className="flex h-9 items-center gap-1 rounded-md border border-white/10 px-2.5 text-xs text-[#9CA3AF] transition-colors hover:border-rose-400/50 hover:text-rose-300 whitespace-nowrap sm:h-8 sm:px-2"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>

                {stage.requiresQuantity && (
                  <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-2.5">
                    <span className="text-xs text-[#9CA3AF]">Quantity</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(category, selectedEntry.quantity - 1)}
                        disabled={selectedEntry.quantity <= 1}
                        aria-label="Decrease quantity"
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-white/12 text-[#F5F7FF] transition-colors hover:border-[#448AFF]/60 disabled:opacity-40 sm:h-7 sm:w-7"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums">
                        {selectedEntry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(category, selectedEntry.quantity + 1)}
                        disabled={selectedEntry.quantity >= 4}
                        aria-label="Increase quantity"
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-white/12 text-[#F5F7FF] transition-colors hover:border-[#448AFF]/60 disabled:opacity-40 sm:h-7 sm:w-7"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Warnings affecting this step */}
            {categoryFindings.length > 0 && (
              <CompatibilityAlertList
                findings={categoryFindings}
                onApplySuggestion={onSelectProduct}
                maxItems={3}
              />
            )}

            {/* Search & filters */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${stage.title.toLowerCase()}…`}
                  aria-label={`Search ${stage.title}`}
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#11131A] pr-9 pl-9 text-base text-[#F5F7FF] placeholder:text-[#9CA3AF]/70 transition-colors focus:border-[#448AFF]/70 focus:outline-none sm:h-10 sm:text-sm"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[#9CA3AF] hover:text-[#F5F7FF]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {filterConfigs.map((cfg) => (
                  <select
                    key={cfg.key}
                    aria-label={cfg.label}
                    value={filterValues[cfg.key] ?? 'all'}
                    onChange={(e) =>
                      setFilterValues((prev) => ({ ...prev, [cfg.key]: e.target.value }))
                    }
                    className="h-10 rounded-md border border-white/10 bg-[#11131A] px-2.5 text-base text-[#F5F7FF] transition-colors focus:border-[#448AFF]/70 focus:outline-none sm:h-8 sm:text-xs"
                  >
                    {cfg.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ))}

                <button
                  type="button"
                  onClick={() => setHideIncompatible((prev) => !prev)}
                  aria-pressed={hideIncompatible}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap sm:h-8 sm:px-2.5 ${
                    hideIncompatible
                      ? 'border-[#448AFF]/60 bg-[#448AFF]/15 text-[#448AFF]'
                      : 'border-white/10 bg-[#11131A] text-[#9CA3AF] hover:text-[#F5F7FF]'
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  <span>Compatible only</span>
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-[#9CA3AF] underline-offset-2 hover:text-[#F5F7FF] hover:underline whitespace-nowrap"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {/* Product list */}
            <div className="space-y-3 pb-2">
              <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                <span>
                  {evaluatedProducts.length} option{evaluatedProducts.length === 1 ? '' : 's'}
                </span>
                <span>Illustrative demo INR pricing</span>
              </div>

              {evaluatedProducts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/12 bg-[#11131A]/50 px-4 py-8 text-center">
                  <p className="text-sm font-medium text-[#F5F7FF]">No matching components</p>
                  <p className="mt-1 text-xs text-[#9CA3AF]">
                    Try adjusting your search or disabling the compatibility filter.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-3 rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-[#F5F7FF] hover:border-[#448AFF]/60"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                evaluatedProducts.map(({ product, compat }) => (
                  <ComponentCard
                    key={product.id}
                    product={product}
                    isSelected={build[category]?.product.id === product.id}
                    compatibility={compat}
                    onSelect={onSelectProduct}
                  />
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Footer navigation controls (desktop; mobile uses sticky bottom bar in Builder) */}
      <div className="hidden items-center justify-between gap-3 border-t border-white/8 bg-[#11131A]/85 px-6 py-3.5 lg:flex">
        <button
          type="button"
          onClick={onPrevious}
          disabled={stageIndex === 0}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/12 px-4 text-sm font-medium text-[#F5F7FF] transition-colors hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Previous</span>
        </button>

        {stageIndex < ASSEMBLY_STAGES.length - 1 ? (
          <button
            type="button"
            onClick={onNext}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#448AFF] px-5 text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#609BFF] whitespace-nowrap"
          >
            <span>Next: {ASSEMBLY_STAGES[stageIndex + 1].shortLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenReview}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#448AFF] px-5 text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#609BFF] whitespace-nowrap"
          >
            <span>Review Build</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
