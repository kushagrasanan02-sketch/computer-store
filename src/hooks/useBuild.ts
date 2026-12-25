import { useCallback, useEffect, useMemo, useState } from 'react';
import { HARDWARE_CATEGORIES } from '../data/assemblyStages';
import type { BuildState, CategoryId, HardwareProduct, SavedBuild } from '../types/hardware';
import { evaluateFullBuild } from '../utils/compatibility';
import { calculateBuildTotal } from '../utils/pricing';
import {
  deserializeBuild,
  loadDraftBuild,
  loadSavedBuilds,
  saveDraftBuild,
  saveSavedBuilds,
  serializeBuild,
} from '../utils/storage';

export function useBuild() {
  const [build, setBuild] = useState<BuildState>(() => loadDraftBuild());
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>(() => loadSavedBuilds());
  const [activeBuildName, setActiveBuildName] = useState<string>('Custom RigForge Build');

  useEffect(() => {
    saveDraftBuild(build);
  }, [build]);

  const compatibility = useMemo(() => evaluateFullBuild(build), [build]);
  const totalInr = useMemo(() => calculateBuildTotal(build), [build]);

  const completedCategories = useMemo(
    () => HARDWARE_CATEGORIES.filter((cat) => Boolean(build[cat])),
    [build],
  );

  const remainingCategories = useMemo(
    () => HARDWARE_CATEGORIES.filter((cat) => !build[cat]),
    [build],
  );

  const selectProduct = useCallback((product: HardwareProduct, quantity?: number) => {
    setBuild((prev) => {
      const currentQty =
        quantity ??
        (prev[product.category]?.product.id === product.id
          ? prev[product.category]!.quantity
          : product.defaultQuantity ?? 1);
      return {
        ...prev,
        [product.category]: {
          product,
          quantity: Math.max(1, Math.min(4, currentQty)),
        },
      };
    });
  }, []);

  const updateQuantity = useCallback((category: CategoryId, quantity: number) => {
    setBuild((prev) => {
      const existing = prev[category];
      if (!existing) return prev;
      return {
        ...prev,
        [category]: {
          ...existing,
          quantity: Math.max(1, Math.min(4, quantity)),
        },
      };
    });
  }, []);

  const removeProduct = useCallback((category: CategoryId) => {
    setBuild((prev) => {
      const next = { ...prev };
      delete next[category];
      return next;
    });
  }, []);

  const resetBuild = useCallback(() => {
    setBuild({});
    setActiveBuildName('Custom RigForge Build');
  }, []);

  const loadSerializedBuild = useCallback(
    (selections: Record<string, { productId: string; quantity: number }>, name?: string) => {
      setBuild(deserializeBuild(selections));
      if (name) setActiveBuildName(name);
    },
    [],
  );

  const saveCurrentBuild = useCallback(
    (name: string, notes?: string): SavedBuild => {
      const cleanName = name.trim() || 'Custom RigForge Build';
      const now = new Date().toISOString();
      const record: SavedBuild = {
        id: `build_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: cleanName,
        notes: notes?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
        totalInr,
        estimatedWattage: compatibility.estimatedWattage,
        compatibilityStatus: compatibility.overallStatus,
        selections: serializeBuild(build),
      };
      setSavedBuilds((prev) => {
        const updated = [record, ...prev];
        saveSavedBuilds(updated);
        return updated;
      });
      setActiveBuildName(cleanName);
      return record;
    },
    [build, compatibility.estimatedWattage, compatibility.overallStatus, totalInr],
  );

  const deleteSavedBuild = useCallback((id: string) => {
    setSavedBuilds((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveSavedBuilds(updated);
      return updated;
    });
  }, []);

  const duplicateSavedBuild = useCallback((id: string) => {
    setSavedBuilds((prev) => {
      const source = prev.find((item) => item.id === id);
      if (!source) return prev;
      const now = new Date().toISOString();
      const copy: SavedBuild = {
        ...source,
        id: `build_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: `${source.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
      };
      const updated = [copy, ...prev];
      saveSavedBuilds(updated);
      return updated;
    });
  }, []);

  return {
    build,
    activeBuildName,
    setActiveBuildName,
    savedBuilds,
    compatibility,
    totalInr,
    completedCategories,
    remainingCategories,
    selectProduct,
    updateQuantity,
    removeProduct,
    resetBuild,
    loadSerializedBuild,
    saveCurrentBuild,
    deleteSavedBuild,
    duplicateSavedBuild,
  };
}
