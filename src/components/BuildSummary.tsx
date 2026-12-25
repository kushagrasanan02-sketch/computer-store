import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { ASSEMBLY_STAGES, CATEGORY_LABELS, HARDWARE_CATEGORIES } from '../data/assemblyStages';
import type { BuildState, CategoryId, FullBuildCompatibility } from '../types/hardware';
import { buildSummaryText, formatInr } from '../utils/pricing';
import { CompatibilityBadge } from './CompatibilityAlert';

interface BuildSummaryProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  build: BuildState;
  buildName: string;
  totalInr: number;
  compatibility: FullBuildCompatibility;
  completedCategories: CategoryId[];
  remainingCategories: CategoryId[];
  onEditCategory: (stageIndex: number) => void;
  onRemoveCategory: (category: CategoryId) => void;
  onResetBuild: () => void;
  onSaveBuild: (name: string) => void;
  onOpenSavedBuilds: () => void;
  onOpenReview: () => void;
}

export function BuildSummary({
  isOpen,
  onToggleOpen,
  build,
  buildName,
  totalInr,
  compatibility,
  completedCategories,
  remainingCategories,
  onEditCategory,
  onRemoveCategory,
  onResetBuild,
  onSaveBuild,
  onOpenSavedBuilds,
  onOpenReview,
}: BuildSummaryProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [draftName, setDraftName] = useState(buildName);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleCopy = async () => {
    const text = buildSummaryText(build, compatibility, buildName);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveBuild(draftName || buildName);
    setSavingPrompt(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleResetConfirmed = () => {
    onResetBuild();
    setConfirmReset(false);
  };

  return (
    <section
      aria-label="Live build summary"
      className="no-print border-t border-white/8 bg-[#11131A]"
    >
      {/* Collapsible header bar */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.02] sm:px-6 lg:px-8"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-display text-sm font-semibold text-[#F5F7FF]">
            Build Summary
          </span>
          <span className="text-xs text-[#9CA3AF] tabular-nums">
            {completedCategories.length} selected · {remainingCategories.length} remaining
          </span>
          <span className="text-xs text-[#9CA3AF] tabular-nums">
            ~{compatibility.estimatedWattage}W peak · Rec. {compatibility.recommendedPsuWatts}W+
          </span>
          <CompatibilityBadge status={compatibility.overallStatus} />
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="font-mono text-sm font-semibold tabular-nums text-[#F5F7FF]">
            {formatInr(totalInr)}
          </span>
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          )}
        </div>
      </button>

      {/* Expanded summary body */}
      {isOpen && (
        <div className="border-t border-white/8 bg-[#08090D]">
          <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
              {/* Selected parts table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/8 text-xs font-medium text-[#9CA3AF]">
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Selected Component</th>
                      <th className="py-2.5 pr-4 text-right">Qty</th>
                      <th className="py-2.5 pr-4 text-right">Price</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {HARDWARE_CATEGORIES.map((cat) => {
                      const entry = build[cat];
                      const stageIdx = ASSEMBLY_STAGES.findIndex((s) => s.id === cat);
                      const status = compatibility.categoryStatus[cat];
                      return (
                        <tr key={cat} className="align-middle">
                          <td className="py-3 pr-4 text-xs font-medium text-[#9CA3AF] whitespace-nowrap">
                            {CATEGORY_LABELS[cat]}
                          </td>
                          <td className="py-3 pr-4">
                            {entry ? (
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-medium text-[#F5F7FF]">
                                  {entry.product.brand} {entry.product.model}
                                </span>
                                {status !== 'compatible' && (
                                  <CompatibilityBadge status={status} compact />
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-[#9CA3AF]/70">Not selected</span>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-[#9CA3AF]">
                            {entry ? entry.quantity : '—'}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-[#F5F7FF] whitespace-nowrap">
                            {entry ? formatInr(entry.product.priceInr * entry.quantity) : '—'}
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onEditCategory(stageIdx)}
                                className="text-xs font-medium text-[#448AFF] hover:underline"
                              >
                                {entry ? 'Edit' : 'Choose'}
                              </button>
                              {entry && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveCategory(cat)}
                                  aria-label={`Remove ${CATEGORY_LABELS[cat]}`}
                                  className="text-[#9CA3AF] transition-colors hover:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Totals & Actions column */}
              <div className="space-y-4 rounded-xl border border-white/8 bg-[#11131A] p-5">
                <div className="space-y-2 border-b border-white/8 pb-4">
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                    <span>Completed steps</span>
                    <span className="font-mono tabular-nums text-[#F5F7FF]">
                      {completedCategories.length} / {HARDWARE_CATEGORIES.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                    <span>Estimated wattage</span>
                    <span className="font-mono tabular-nums text-[#F5F7FF]">
                      ~{compatibility.estimatedWattage}W
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                    <span>Recommended PSU</span>
                    <span className="font-mono tabular-nums text-[#F5F7FF]">
                      {compatibility.recommendedPsuWatts}W+
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm font-medium text-[#F5F7FF]">Estimated total</span>
                    <span className="font-mono text-lg font-semibold tabular-nums text-[#F5F7FF]">
                      {formatInr(totalInr)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Illustrative INR estimates. Actual retail pricing may vary.
                  </p>
                </div>

                {compatibility.findings.length > 0 && (
                  <p className="text-xs text-amber-200">
                    {compatibility.findings.length} compatibility note
                    {compatibility.findings.length === 1 ? '' : 's'} active. Check Review Build for
                    details and replacements.
                  </p>
                )}

                {/* Inline save build form */}
                {savingPrompt ? (
                  <form onSubmit={handleSaveSubmit} className="space-y-2">
                    <label className="block text-xs text-[#9CA3AF]" htmlFor="summary-build-name">
                      Build name
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="summary-build-name"
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        placeholder="e.g. 1440p Esports Rig"
                        className="h-9 flex-1 rounded-md border border-white/12 bg-[#08090D] px-2.5 text-xs text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => setSavingPrompt(false)}
                        aria-label="Cancel saving"
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-white/12 text-[#9CA3AF] hover:text-[#F5F7FF]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="submit"
                      className="h-9 w-full rounded-md bg-[#448AFF] text-xs font-semibold text-[#08090D] hover:bg-[#609BFF]"
                    >
                      Save Locally
                    </button>
                  </form>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(buildName);
                        setSavingPrompt(true);
                      }}
                      disabled={completedCategories.length === 0}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-white/12 px-3 text-xs font-medium text-[#F5F7FF] transition-colors hover:border-[#448AFF]/60 disabled:opacity-40 whitespace-nowrap"
                    >
                      {savedNotice ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Save Build</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={onOpenSavedBuilds}
                      className="inline-flex h-9 items-center justify-center rounded-md border border-white/12 px-3 text-xs font-medium text-[#F5F7FF] transition-colors hover:border-[#448AFF]/60 whitespace-nowrap"
                    >
                      Load Saved
                    </button>

                    <button
                      type="button"
                      onClick={handleCopy}
                      disabled={completedCategories.length === 0}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-white/12 px-3 text-xs font-medium text-[#F5F7FF] transition-colors hover:border-[#448AFF]/60 disabled:opacity-40 whitespace-nowrap"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy List</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handlePrint}
                      disabled={completedCategories.length === 0}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-white/12 px-3 text-xs font-medium text-[#F5F7FF] transition-colors hover:border-[#448AFF]/60 disabled:opacity-40 whitespace-nowrap"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Export Print</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenReview}
                  className="h-10 w-full rounded-lg bg-[#448AFF] text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#609BFF]"
                >
                  Open Final Build Reveal
                </button>

                {confirmReset ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs">
                    <span className="text-rose-200">Clear all parts?</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="text-[#D1D5DB] hover:text-[#F5F7FF]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleResetConfirmed}
                        className="font-semibold text-rose-300 hover:underline"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    disabled={completedCategories.length === 0}
                    className="inline-flex w-full items-center justify-center gap-1.5 py-1 text-xs text-[#9CA3AF] transition-colors hover:text-rose-300 disabled:opacity-40"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset build</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
