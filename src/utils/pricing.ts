import { CATEGORY_LABELS, HARDWARE_CATEGORIES } from '../data/assemblyStages';
import type { BuildState, FullBuildCompatibility } from '../types/hardware';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatInr(amount: number): string {
  return inrFormatter.format(Math.round(amount));
}

export function calculateBuildTotal(build: BuildState): number {
  let total = 0;
  for (const cat of HARDWARE_CATEGORIES) {
    const entry = build[cat];
    if (entry) {
      total += entry.product.priceInr * entry.quantity;
    }
  }
  return total;
}

export function estimateSystemWattage(build: BuildState): number {
  // Base overhead covers motherboard VRMs, USB peripherals, chipset, and pump losses
  let total = 35;

  if (build.motherboard) {
    total += build.motherboard.product.wattageEstimate ?? 45;
  }
  if (build.cpu) {
    total += build.cpu.product.specs.peakPowerWatts;
  }
  if (build.gpu) {
    total += build.gpu.product.specs.tdpWatts;
  }
  if (build.storage) {
    total += (build.storage.product.wattageEstimate ?? 7) * build.storage.quantity;
  }
  if (build.ram) {
    total += (build.ram.product.wattageEstimate ?? 10) * build.ram.quantity;
  }
  if (build.cooler) {
    total += build.cooler.product.wattageEstimate ?? 10;
  }
  if (build.fans) {
    total += (build.fans.product.wattageEstimate ?? 6) * build.fans.quantity;
  }

  return Math.round(total);
}

export function getRecommendedPsuWatts(estimatedWattage: number): number {
  if (estimatedWattage <= 120) return 550;
  const withHeadroom = estimatedWattage * 1.35;
  return Math.max(550, Math.ceil(withHeadroom / 50) * 50);
}

export function buildSummaryText(
  build: BuildState,
  compatibility: FullBuildCompatibility,
  buildName = 'Custom RigForge Build',
): string {
  const total = calculateBuildTotal(build);
  const lines: string[] = [
    `${buildName} — RigForge PC Build Summary`,
    `Note: Prices are illustrative INR estimates.`,
    `--------------------------------------------------`,
  ];

  for (const cat of HARDWARE_CATEGORIES) {
    const entry = build[cat];
    if (entry) {
      const lineTotal = entry.product.priceInr * entry.quantity;
      const qtyLabel = entry.quantity > 1 ? ` ×${entry.quantity}` : '';
      lines.push(
        `${CATEGORY_LABELS[cat]}: ${entry.product.brand} ${entry.product.model}${qtyLabel} — ${formatInr(lineTotal)}`,
      );
    } else {
      lines.push(`${CATEGORY_LABELS[cat]}: Not selected`);
    }
  }

  lines.push(`--------------------------------------------------`);
  lines.push(`Estimated Total: ${formatInr(total)}`);
  lines.push(`Estimated Peak Draw: ~${compatibility.estimatedWattage}W`);
  lines.push(`Recommended PSU: ${compatibility.recommendedPsuWatts}W+`);
  lines.push(
    `Compatibility: ${
      compatibility.overallStatus === 'compatible'
        ? 'All checks passed'
        : compatibility.overallStatus === 'verify'
          ? 'Needs verification'
          : 'Incompatible issues found'
    }`,
  );

  if (compatibility.findings.length > 0) {
    lines.push('');
    lines.push('Checks & Warnings:');
    for (const f of compatibility.findings) {
      lines.push(`- [${f.severity.toUpperCase()}] ${f.title}: ${f.message}`);
    }
  }

  return lines.join('\n');
}
