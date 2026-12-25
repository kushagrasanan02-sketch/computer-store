import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Printer,
  Save,
  X,
} from 'lucide-react';
import { CompatibilityAlertList, CompatibilityBadge } from '../components/CompatibilityAlert';
import { QuoteModal } from '../components/QuoteModal';
import { ASSEMBLY_STAGES, CATEGORY_LABELS, HARDWARE_CATEGORIES } from '../data/assemblyStages';
import type {
  BuildState,
  CategoryId,
  FullBuildCompatibility,
  HardwareProduct,
} from '../types/hardware';
import { buildSummaryText, formatInr } from '../utils/pricing';

interface BuildReviewProps {
  build: BuildState;
  buildName: string;
  totalInr: number;
  compatibility: FullBuildCompatibility;
  onEditStage: (stageIndex: number) => void;
  onSelectProduct: (product: HardwareProduct) => void;
  onSaveBuild: (name: string) => void;
  onBackToBuilder: () => void;
}

export function BuildReview({
  build,
  buildName,
  totalInr,
  compatibility,
  onEditStage,
  onSelectProduct,
  onSaveBuild,
  onBackToBuilder,
}: BuildReviewProps) {
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [nameInput, setNameInput] = useState(buildName);
  const [savedToast, setSavedToast] = useState(false);
  const [imgError, setImgError] = useState(false);

  const selectedCount = HARDWARE_CATEGORIES.filter((c) => Boolean(build[c])).length;
  const psuWattage = build.psu?.product.specs.wattage ?? 0;
  const loadPct =
    psuWattage > 0 ? Math.min(100, Math.round((compatibility.estimatedWattage / psuWattage) * 100)) : 0;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText(build, compatibility, buildName));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveBuild(nameInput || buildName);
    setSavingName(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Hero reveal card showing final RGB frame */}
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#11131A]">
        <div className="grid items-stretch lg:grid-cols-[1.15fr_1fr]">
          <div className="relative aspect-video bg-[#08090D] lg:aspect-auto lg:min-h-[340px]">
            {!imgError ? (
              <img
                src="/products/cat-final.webp"
                alt="Completed RigForge illuminated RGB gaming PC showcase"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#08090D] text-sm text-[#9CA3AF]">
                Final RGB showcase preview
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090D]/80 via-transparent to-transparent"
            />
            <div className="absolute bottom-3 left-4 text-[11px] text-[#D1D5DB]">
              Assembly visualization · Fixed showcase final frame
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                <span>{buildName}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{selectedCount}/9 selected</span>
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F7FF] text-balance sm:text-4xl">
                Your Gaming Rig Is Ready.
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#9CA3AF]">
                Inspect your full parts breakdown, live compatibility checks, and estimated power
                headroom before saving or requesting a local quote summary.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/8 pt-5">
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Total Estimated Cost</div>
                  <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#F5F7FF]">
                    {formatInr(totalInr)}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">Illustrative INR pricing</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Compatibility</div>
                  <div className="mt-1.5">
                    <CompatibilityBadge status={compatibility.overallStatus} />
                  </div>
                  <div className="mt-1 font-mono text-xs tabular-nums text-[#9CA3AF]">
                    ~{compatibility.estimatedWattage}W peak · Rec. {compatibility.recommendedPsuWatts}W+
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print mt-6 space-y-3">
              {savingName ? (
                <form onSubmit={handleSaveSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Name this build"
                    className="h-10 flex-1 rounded-lg border border-white/15 bg-[#08090D] px-3 text-sm text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-lg bg-[#448AFF] px-4 text-xs font-semibold text-[#08090D]"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavingName(false)}
                    aria-label="Cancel"
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-[#9CA3AF]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setQuoteOpen(true)}
                    disabled={selectedCount === 0}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#448AFF] px-5 text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#609BFF] disabled:opacity-40 whitespace-nowrap"
                  >
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    <span>Request Quote</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBackToBuilder}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 px-4 text-sm font-medium text-[#F5F7FF] hover:border-white/30 whitespace-nowrap"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Edit Build</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(buildName);
                    setSavingName(true);
                  }}
                  disabled={selectedCount === 0}
                  className="inline-flex items-center gap-1.5 text-[#D1D5DB] hover:text-[#448AFF] disabled:opacity-40"
                >
                  {savedToast ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{savedToast ? 'Saved to My Builds' : 'Save Build'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={selectedCount === 0}
                  className="inline-flex items-center gap-1.5 text-[#D1D5DB] hover:text-[#448AFF] disabled:opacity-40"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? 'Copied summary' : 'Copy Build'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={selectedCount === 0}
                  className="inline-flex items-center gap-1.5 text-[#D1D5DB] hover:text-[#448AFF] disabled:opacity-40"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Sheet</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compatibility results & Power meter */}
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#F5F7FF]">
            Complete Hardware List
          </h2>
          <div className="overflow-x-auto rounded-xl border border-white/8 bg-[#11131A] print-surface">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/8 text-xs font-medium text-[#9CA3AF]">
                  <th className="px-4 py-3">Component</th>
                  <th className="px-4 py-3">Selected Part</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Est. INR</th>
                  <th className="no-print px-4 py-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {HARDWARE_CATEGORIES.map((cat: CategoryId) => {
                  const entry = build[cat];
                  const stageIdx = ASSEMBLY_STAGES.findIndex((s) => s.id === cat);
                  const status = compatibility.categoryStatus[cat];
                  return (
                    <tr key={cat}>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#9CA3AF] whitespace-nowrap print-muted">
                        {CATEGORY_LABELS[cat]}
                      </td>
                      <td className="px-4 py-3.5">
                        {entry ? (
                          <div>
                            <div className="flex flex-wrap items-center gap-2 font-medium text-[#F5F7FF]">
                              <span>
                                {entry.product.brand} {entry.product.model}
                              </span>
                              {status !== 'compatible' && (
                                <CompatibilityBadge status={status} compact />
                              )}
                            </div>
                            <div className="mt-0.5 text-xs text-[#9CA3AF] print-muted">
                              {entry.product.shortSpec}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-[#9CA3AF]/70">Not selected</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#9CA3AF]">
                        {entry ? entry.quantity : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-sm font-medium tabular-nums text-[#F5F7FF] whitespace-nowrap">
                        {entry ? formatInr(entry.product.priceInr * entry.quantity) : '—'}
                      </td>
                      <td className="no-print px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onEditStage(stageIdx)}
                          className="text-xs font-medium text-[#448AFF] hover:underline whitespace-nowrap"
                        >
                          {entry ? 'Change' : 'Select'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="space-y-6">
          {/* Power requirement summary */}
          <div className="rounded-xl border border-white/8 bg-[#11131A] p-5">
            <h2 className="font-display text-lg font-semibold text-[#F5F7FF]">Power Estimate</h2>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Estimated peak draw</span>
                <span className="font-mono font-semibold tabular-nums text-[#F5F7FF]">
                  ~{compatibility.estimatedWattage}W
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Recommended PSU</span>
                <span className="font-mono font-semibold tabular-nums text-[#F5F7FF]">
                  {compatibility.recommendedPsuWatts}W+
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Selected PSU</span>
                <span className="font-mono font-semibold tabular-nums text-[#F5F7FF]">
                  {psuWattage > 0 ? `${psuWattage}W` : 'None'}
                </span>
              </div>
            </div>

            {psuWattage > 0 && (
              <div className="mt-4">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-300 ${
                      loadPct > 85
                        ? 'bg-rose-400'
                        : loadPct > 72
                          ? 'bg-amber-300'
                          : 'bg-[#448AFF]'
                    }`}
                    style={{ width: `${loadPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-[#9CA3AF] tabular-nums">
                  <span>{loadPct}% estimated load</span>
                  <span>{Math.max(0, psuWattage - compatibility.estimatedWattage)}W headroom</span>
                </div>
              </div>
            )}
          </div>

          {/* Compatibility report */}
          <div className="space-y-3 rounded-xl border border-white/8 bg-[#11131A] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F5F7FF]">Compatibility</h2>
              <CompatibilityBadge status={compatibility.overallStatus} />
            </div>

            {compatibility.missingRequiredCategories.length > 0 && (
              <p className="text-xs leading-relaxed text-amber-200">
                Missing required parts:{' '}
                {compatibility.missingRequiredCategories.map((c) => CATEGORY_LABELS[c]).join(', ')}.
              </p>
            )}

            {compatibility.findings.length === 0 ? (
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                {compatibility.missingRequiredCategories.length === 0
                  ? 'All hardware checks passed for socket, memory, clearance, storage slots, and PSU delivery.'
                  : 'No conflicts detected among selected parts so far.'}
              </p>
            ) : (
              <CompatibilityAlertList
                findings={compatibility.findings}
                onApplySuggestion={onSelectProduct}
              />
            )}
          </div>
        </aside>
      </div>

      <QuoteModal
        isOpen={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        build={build}
        buildName={buildName}
        totalInr={totalInr}
        compatibility={compatibility}
      />
    </main>
  );
}
