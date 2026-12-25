import { getProductById } from '../data/products';
import type { BuildState, CategoryId, LocalQuoteRecord, SavedBuild } from '../types/hardware';

const KEYS = {
  draftBuild: 'rigforge_draft_build_v1',
  savedBuilds: 'rigforge_saved_builds_v1',
  quotes: 'rigforge_local_quotes_v1',
};

export function serializeBuild(build: BuildState): Record<string, { productId: string; quantity: number }> {
  const result: Record<string, { productId: string; quantity: number }> = {};
  (Object.keys(build) as CategoryId[]).forEach((cat) => {
    const item = build[cat];
    if (item) {
      result[cat] = { productId: item.product.id, quantity: item.quantity };
    }
  });
  return result;
}

export function deserializeBuild(
  raw: Record<string, { productId: string; quantity: number }> | null | undefined,
): BuildState {
  if (!raw || typeof raw !== 'object') return {};
  const next: Record<string, unknown> = {};
  Object.entries(raw).forEach(([cat, entry]) => {
    if (!entry || typeof entry.productId !== 'string') return;
    const product = getProductById(entry.productId);
    if (product && product.category === cat) {
      next[cat] = {
        product,
        quantity: Math.max(1, Math.min(8, Number(entry.quantity) || 1)),
      };
    }
  });
  return next as BuildState;
}

export function loadDraftBuild(): BuildState {
  try {
    const stored = localStorage.getItem(KEYS.draftBuild);
    if (!stored) return {};
    return deserializeBuild(JSON.parse(stored));
  } catch {
    return {};
  }
}

export function saveDraftBuild(build: BuildState): void {
  try {
    localStorage.setItem(KEYS.draftBuild, JSON.stringify(serializeBuild(build)));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function loadSavedBuilds(): SavedBuild[] {
  try {
    const stored = localStorage.getItem(KEYS.savedBuilds);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedBuilds(builds: SavedBuild[]): boolean {
  try {
    localStorage.setItem(KEYS.savedBuilds, JSON.stringify(builds));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalQuotes(): LocalQuoteRecord[] {
  try {
    const stored = localStorage.getItem(KEYS.quotes);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalQuote(quote: LocalQuoteRecord): boolean {
  try {
    const existing = loadLocalQuotes();
    localStorage.setItem(KEYS.quotes, JSON.stringify([quote, ...existing].slice(0, 20)));
    return true;
  } catch {
    return false;
  }
}
