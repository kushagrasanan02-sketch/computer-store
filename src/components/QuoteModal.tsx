import { useState } from 'react';
import { Check, CheckCircle2, Copy, Printer, X } from 'lucide-react';
import { CATEGORY_LABELS, HARDWARE_CATEGORIES } from '../data/assemblyStages';
import type { BuildState, FullBuildCompatibility, LocalQuoteRecord } from '../types/hardware';
import { formatInr } from '../utils/pricing';
import { saveLocalQuote } from '../utils/storage';

interface QuoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  build: BuildState;
  buildName: string;
  totalInr: number;
  compatibility: FullBuildCompatibility;
}

export function QuoteModal({
  isOpen,
  onClose,
  build,
  buildName,
  totalInr,
  compatibility,
}: QuoteModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState('');
  const [assemblyOption, setAssemblyOption] = useState<
    'Full Assembly + Testing' | 'DIY Parts Kit'
  >('Full Assembly + Testing');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [createdQuote, setCreatedQuote] = useState<LocalQuoteRecord | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const assemblyFee = assemblyOption === 'Full Assembly + Testing' ? 2499 : 0;
  const grandTotal = totalInr + assemblyFee;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerEmail.trim()) {
      setError('Please enter your name and email address to generate the local quote summary.');
      return;
    }
    setError('');

    const items = HARDWARE_CATEGORIES.map((cat) => {
      const entry = build[cat];
      if (!entry) return null;
      return {
        categoryLabel: CATEGORY_LABELS[cat],
        name: `${entry.product.brand} ${entry.product.model}`,
        quantity: entry.quantity,
        unitPriceInr: entry.product.priceInr,
        lineTotalInr: entry.product.priceInr * entry.quantity,
      };
    }).filter((item): item is NonNullable<typeof item> => Boolean(item));

    const quote: LocalQuoteRecord = {
      referenceId: `RF-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim() || 'Not provided',
      city: city.trim() || 'India',
      assemblyOption,
      notes: notes.trim(),
      buildName,
      totalInr: grandTotal,
      estimatedWattage: compatibility.estimatedWattage,
      items,
    };

    saveLocalQuote(quote);
    setCreatedQuote(quote);
  };

  const handleCopyQuote = async () => {
    if (!createdQuote) return;
    const text = [
      `RigForge Local Quote Summary (${createdQuote.referenceId})`,
      `Note: Local demo summary only — no email or order was transmitted.`,
      `Customer: ${createdQuote.customerName} (${createdQuote.customerEmail})`,
      `City: ${createdQuote.city} · Option: ${createdQuote.assemblyOption}`,
      `Build: ${createdQuote.buildName}`,
      `---`,
      ...createdQuote.items.map(
        (i) => `${i.categoryLabel}: ${i.name} ×${i.quantity} — ${formatInr(i.lineTotalInr)}`,
      ),
      ...(assemblyFee > 0 ? [`Assembly & Burn-in Test: ${formatInr(assemblyFee)}`] : []),
      `---`,
      `Estimated Total: ${formatInr(createdQuote.totalInr)}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleClose = () => {
    setCreatedQuote(null);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-modal-title"
    >
      <div className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#11131A] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl rig-scroll sm:p-6">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close quote modal"
          className="absolute top-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-[#9CA3AF] hover:text-[#F5F7FF] sm:top-4 sm:right-4 sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {!createdQuote ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="pr-10">
              <h2 id="quote-modal-title" className="font-display text-2xl font-semibold text-[#F5F7FF]">
                Request Local Quote
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                Demo mode: generates a printable quote summary stored locally in your browser. It
                does not transmit an email or place an order.
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="q-name" className="text-xs font-medium text-[#D1D5DB]">
                  Full name *
                </label>
                <input
                  id="q-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="h-11 w-full rounded-lg border border-white/12 bg-[#08090D] px-3 text-base text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="q-email" className="text-xs font-medium text-[#D1D5DB]">
                  Email address *
                </label>
                <input
                  id="q-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="aarav@example.com"
                  className="h-11 w-full rounded-lg border border-white/12 bg-[#08090D] px-3 text-base text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="q-phone" className="text-xs font-medium text-[#D1D5DB]">
                  Phone (optional)
                </label>
                <input
                  id="q-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="h-11 w-full rounded-lg border border-white/12 bg-[#08090D] px-3 text-base text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="q-city" className="text-xs font-medium text-[#D1D5DB]">
                  City
                </label>
                <input
                  id="q-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="h-11 w-full rounded-lg border border-white/12 bg-[#08090D] px-3 text-base text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#D1D5DB]">Fulfillment option</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {(['Full Assembly + Testing', 'DIY Parts Kit'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setAssemblyOption(option)}
                    className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                      assemblyOption === option
                        ? 'border-[#448AFF]/70 bg-[#448AFF]/12 text-[#F5F7FF]'
                        : 'border-white/10 bg-[#08090D] text-[#9CA3AF] hover:border-white/25'
                    }`}
                  >
                    <div className="font-semibold">{option}</div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px]">
                      {option === 'Full Assembly + Testing' ? `+${formatInr(2499)} est.` : '₹0 fee'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="q-notes" className="text-xs font-medium text-[#D1D5DB]">
                Notes (optional)
              </label>
              <textarea
                id="q-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred OS installation, cable color theme, delivery timeline…"
                className="w-full rounded-lg border border-white/12 bg-[#08090D] px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#448AFF] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between border-t border-white/8 pt-4">
              <div>
                <div className="text-[11px] text-[#9CA3AF]">Estimated total</div>
                <div className="font-mono text-lg font-semibold tabular-nums text-[#F5F7FF]">
                  {formatInr(grandTotal)}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-10 rounded-lg border border-white/12 px-4 text-sm text-[#9CA3AF] hover:text-[#F5F7FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#448AFF] px-5 text-sm font-semibold text-[#08090D] hover:bg-[#609BFF]"
                >
                  Generate Quote
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" aria-hidden="true" />
              <div>
                <h2 id="quote-modal-title" className="font-display text-xl font-semibold text-[#F5F7FF]">
                  Quote Summary Created
                </h2>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Reference <span className="font-mono text-[#F5F7FF]">{createdQuote.referenceId}</span>{' '}
                  · Saved locally in browser storage. No email or order was sent.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/8 bg-[#08090D] p-4 text-xs">
              <div className="grid grid-cols-2 gap-2 border-b border-white/8 pb-3">
                <div>
                  <span className="text-[#9CA3AF]">Name: </span>
                  <span className="text-[#F5F7FF]">{createdQuote.customerName}</span>
                </div>
                <div>
                  <span className="text-[#9CA3AF]">Email: </span>
                  <span className="text-[#F5F7FF]">{createdQuote.customerEmail}</span>
                </div>
                <div>
                  <span className="text-[#9CA3AF]">City: </span>
                  <span className="text-[#F5F7FF]">{createdQuote.city}</span>
                </div>
                <div>
                  <span className="text-[#9CA3AF]">Build: </span>
                  <span className="text-[#F5F7FF]">{createdQuote.buildName}</span>
                </div>
              </div>

              <div className="mt-3 space-y-1.5">
                {createdQuote.items.map((item) => (
                  <div key={item.categoryLabel} className="flex justify-between gap-2">
                    <span className="truncate text-[#D1D5DB]">
                      {item.categoryLabel}: {item.name}
                      {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-[#F5F7FF]">
                      {formatInr(item.lineTotalInr)}
                    </span>
                  </div>
                ))}
                {assemblyFee > 0 && (
                  <div className="flex justify-between gap-2 text-[#9CA3AF]">
                    <span>Assembly &amp; Burn-in Testing (est.)</span>
                    <span className="font-mono tabular-nums">{formatInr(assemblyFee)}</span>
                  </div>
                )}
              </div>

              <div className="mt-3 flex justify-between border-t border-white/8 pt-3 text-sm font-semibold">
                <span className="text-[#F5F7FF]">Estimated Quote Total</span>
                <span className="font-mono tabular-nums text-[#448AFF]">
                  {formatInr(createdQuote.totalInr)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyQuote}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3.5 text-xs font-medium text-[#F5F7FF] hover:border-[#448AFF]/60"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Quote'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3.5 text-xs font-medium text-[#F5F7FF] hover:border-[#448AFF]/60"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-9 rounded-lg bg-[#448AFF] px-4 text-xs font-semibold text-[#08090D] hover:bg-[#609BFF]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
