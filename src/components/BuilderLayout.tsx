import type { ReactNode } from 'react';

interface BuilderLayoutProps {
  leftPanel: ReactNode;
  rightPanel: ReactNode;
  stageBar: ReactNode;
  mobileFooter: ReactNode;
}

/**
 * Responsive split configurator shell:
 * - Desktop: 38% left panel / 62% right sticky assembly canvas
 * - Mobile: preview visible at top, component selection below, compact sticky bottom bar
 */
export function BuilderLayout({
  leftPanel,
  rightPanel,
  stageBar,
  mobileFooter,
}: BuilderLayoutProps) {
  return (
    <div className="flex h-full w-full flex-col bg-[#08090D]">
      {/* Desktop stage rail */}
      <div className="hidden border-b border-white/8 bg-[#0B0D14]/95 px-6 py-2.5 lg:block lg:px-8">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
          <div className="min-w-0 flex-1">{stageBar}</div>
          <span className="hidden shrink-0 text-[11px] text-[#9CA3AF] xl:inline whitespace-nowrap">
            Scroll page to assemble
          </span>
        </div>
      </div>

      {/* Main split workspace */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:min-h-0 lg:flex-row">
        {/* Right panel renders FIRST on mobile so PC preview stays at the top */}
        <section
          aria-label="PC assembly visualization"
          className="order-1 w-full border-b border-white/8 lg:order-2 lg:flex lg:w-[62%] lg:flex-col lg:border-b-0 lg:border-l xl:w-[63%]"
        >
          {rightPanel}
        </section>

        {/* Mobile stage rail right beneath top preview */}
        <div className="order-2 border-b border-white/8 bg-[#0B0D14] px-4 py-2 lg:hidden">
          {stageBar}
        </div>

        {/* Left panel: 38% desktop width */}
        <section
          aria-label="Component configurator"
          className="order-3 w-full bg-[#08090D] pb-24 lg:order-1 lg:flex lg:w-[38%] lg:flex-col lg:overflow-hidden lg:pb-0 xl:w-[37%]"
        >
          {leftPanel}
        </section>
      </div>

      {/* Compact mobile sticky bottom bar respecting iOS safe area */}
      <div className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-white/10 glass-panel lg:hidden">
        <div className="h-[60px]">{mobileFooter}</div>
      </div>
    </div>
  );
}
