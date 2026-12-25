import { useState } from 'react';
import { ArrowRight, Check, Copy, Cpu, Files, Search, Trash2 } from 'lucide-react';
import { CompatibilityBadge } from '../components/CompatibilityAlert';
import { getProductById, STARTER_PRESETS } from '../data/products';
import type { SavedBuild } from '../types/hardware';
import { formatInr } from '../utils/pricing';

interface SavedBuildsProps {
  savedBuilds: SavedBuild[];
  onLoadBuild: (selections: Record<string, { productId: string; quantity: number }>, name: string) => void;
  onDuplicateBuild: (id: string) => void;
  onDeleteBuild: (id: string) => void;
  onBackToBuilder: () => void;
}

export function SavedBuilds({
  savedBuilds,
  onLoadBuild,
  onDuplicateBuild,
  onDeleteBuild,
  onBackToBuilder,
}: SavedBuildsProps) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = savedBuilds.filter((b) =>
    b.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const handleCopySaved = async (saved: SavedBuild) => {
    const lines = [
      `${saved.name} — RigForge Saved Build`,
      ...Object.entries(saved.selections).map(([cat, entry]) => {
        const prod = getProductById(entry.productId);
        return prod
          ? `${cat.toUpperCase()}: ${prod.brand} ${prod.model} ×${entry.quantity} — ${formatInr(prod.priceInr * entry.quantity)}`
          : null;
      }),
      `Estimated Total: ${formatInr(saved.totalInr)}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(saved.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#F5F7FF]">
            My Builds
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Builds saved locally in this browser. Load any configuration to edit or review it.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToBuilder}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#448AFF] px-4 text-sm font-semibold text-[#08090D] hover:bg-[#609BFF] whitespace-nowrap"
        >
          <span>Open PC Builder</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Starter presets */}
      <section aria-label="Starter rig presets" className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F5F7FF]">Starter Templates</h2>
          <span className="text-xs text-[#9CA3AF]">Quick starting configurations</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {STARTER_PRESETS.map((preset) => {
            const presetTotal = Object.values(preset.selections).reduce((acc, s) => {
              const p = getProductById(s.productId);
              return acc + (p ? p.priceInr * s.quantity : 0);
            }, 0);

            return (
              <div
                key={preset.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/8 bg-[#11131A] p-5 transition-colors hover:border-[#448AFF]/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-semibold text-[#F5F7FF]">
                      {preset.name}
                    </h3>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#F5F7FF]">
                      {formatInr(presetTotal)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9CA3AF]">{preset.tagline}</p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[#9CA3AF]">Illustrative demo pricing</span>
                  <button
                    type="button"
                    onClick={() => onLoadBuild(preset.selections, preset.name)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#448AFF]/40 bg-[#448AFF]/12 px-3.5 text-xs font-medium text-[#448AFF] hover:bg-[#448AFF] hover:text-[#08090D] transition-colors whitespace-nowrap"
                  >
                    <span>Load Template</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Saved rigs */}
      <section aria-label="Saved local builds" className="mt-10">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F5F7FF]">
            Saved Configurations ({savedBuilds.length})
          </h2>
          {savedBuilds.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved builds…"
                aria-label="Search saved builds"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#11131A] pr-3 pl-9 text-base text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none sm:h-9 sm:text-xs"
              />
            </div>
          )}
        </div>

        {savedBuilds.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/12 bg-[#11131A]/60 px-6 py-14 text-center">
            <Cpu className="mx-auto h-8 w-8 text-[#9CA3AF]/60" aria-hidden="true" />
            <h3 className="mt-3 font-display text-lg font-semibold text-[#F5F7FF]">
              No saved builds yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#9CA3AF]">
              Configure components in the PC Builder and select Save Build to keep multiple rigs
              stored locally on this device.
            </p>
            <button
              type="button"
              onClick={onBackToBuilder}
              className="mt-5 h-10 rounded-lg bg-[#448AFF] px-5 text-sm font-semibold text-[#08090D] hover:bg-[#609BFF]"
            >
              Start Building
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-white/8 bg-[#11131A] px-6 py-10 text-center text-sm text-[#9CA3AF]">
            No saved builds match “{search}”.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((saved) => {
              const partCount = Object.keys(saved.selections).length;
              const dateStr = new Date(saved.updatedAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });
              const cpu = saved.selections.cpu
                ? getProductById(saved.selections.cpu.productId)
                : undefined;
              const gpu = saved.selections.gpu
                ? getProductById(saved.selections.gpu.productId)
                : undefined;

              return (
                <article
                  key={saved.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-white/8 bg-[#11131A] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-lg font-semibold text-[#F5F7FF]">
                          {saved.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#9CA3AF]">
                          {partCount}/9 components · Saved {dateStr}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-base font-semibold tabular-nums text-[#F5F7FF]">
                        {formatInr(saved.totalInr)}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1 border-t border-white/6 pt-3 text-xs text-[#D1D5DB]">
                      <div>CPU: {cpu ? `${cpu.brand} ${cpu.model}` : 'Not selected'}</div>
                      <div>GPU: {gpu ? `${gpu.brand} ${gpu.model}` : 'Not selected'}</div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <CompatibilityBadge status={saved.compatibilityStatus} />
                      <span className="font-mono tabular-nums text-[#9CA3AF]">
                        ~{saved.estimatedWattage}W peak
                      </span>
                    </div>
                  </div>

                  {confirmDeleteId === saved.id ? (
                    <div className="flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs">
                      <span className="text-rose-200">Delete “{saved.name}”?</span>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[#D1D5DB] hover:text-[#F5F7FF]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBuild(saved.id);
                            setConfirmDeleteId(null);
                          }}
                          className="font-semibold text-rose-300 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/6 pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopySaved(saved)}
                          title="Copy summary"
                          aria-label={`Copy ${saved.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-[#9CA3AF] hover:text-[#F5F7FF]"
                        >
                          {copiedId === saved.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateBuild(saved.id)}
                          title="Duplicate build"
                          aria-label={`Duplicate ${saved.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-[#9CA3AF] hover:text-[#F5F7FF]"
                        >
                          <Files className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(saved.id)}
                          title="Delete build"
                          aria-label={`Delete ${saved.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-[#9CA3AF] hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onLoadBuild(saved.selections, saved.name)}
                        className="h-8 rounded-md bg-[#F5F7FF] px-3.5 text-xs font-semibold text-[#08090D] hover:bg-[#448AFF] transition-colors whitespace-nowrap"
                      >
                        Load Build
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
