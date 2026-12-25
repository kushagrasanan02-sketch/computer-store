import { useCallback, useEffect, useRef, useState } from 'react';
import { ASSEMBLY_STAGES, FRAME_SEQUENCE_CONFIG, getFrameUrl } from '../data/assemblyStages';

export interface ScrollFramesState {
  loadedCount: number;
  totalFrames: number;
  progress: number; // 0..1
  isInitialReady: boolean;
  useVideoFallback: boolean;
  osPrefersReducedMotion: boolean;
  getBestAvailableFrame: (frameNumber: number) => HTMLImageElement | null;
}

/**
 * Progressively preloads ALL 330 extracted WebP assembly frames:
 * 1. Priority phase: all 10 stage poster keyframes + opening frames 1..28.
 * 2. Background batch phase: streams remaining frames in controlled chunks.
 * Always caches the full sequence so scroll scrubbing, stage gliding, and
 * auto-play work smoothly regardless of OS animation preferences.
 */
export function useScrollFrames(): ScrollFramesState {
  const { totalFrames, priorityFrameCount, batchSize } = FRAME_SEQUENCE_CONFIG;
  const framesRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const failedCountRef = useRef(0);

  const [loadedCount, setLoadedCount] = useState(0);
  const [isInitialReady, setIsInitialReady] = useState(false);
  const [useVideoFallback, setUseVideoFallback] = useState(false);
  const [osPrefersReducedMotion, setOsPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setOsPrefersReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadedSet = new Set<number>();

    const loadSingleFrame = (frameNumber: number): Promise<boolean> => {
      if (framesRef.current.has(frameNumber)) return Promise.resolve(true);

      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (cancelled) {
            resolve(false);
            return;
          }
          framesRef.current.set(frameNumber, img);
          if (!loadedSet.has(frameNumber)) {
            loadedSet.add(frameNumber);
            // Throttle React count updates slightly during fast batch caching
            if (loadedSet.size <= 35 || loadedSet.size % 6 === 0 || loadedSet.size === totalFrames) {
              setLoadedCount(loadedSet.size);
            }
          }
          resolve(true);
        };
        img.onerror = () => {
          failedCountRef.current += 1;
          resolve(false);
        };
        img.src = getFrameUrl(frameNumber);
      });
    };

    const run = async () => {
      // Phase 1: Stage poster frames + opening sequence frames
      const prioritySet = new Set<number>();
      for (let i = 1; i <= Math.min(priorityFrameCount, totalFrames); i += 1) {
        prioritySet.add(i);
      }
      for (const stage of ASSEMBLY_STAGES) {
        prioritySet.add(stage.posterFrame);
        prioritySet.add(stage.startFrame);
      }

      const priorityFrames = Array.from(prioritySet).sort((a, b) => a - b);
      const priorityResults = await Promise.all(priorityFrames.map(loadSingleFrame));

      if (cancelled) return;

      const succeeded = priorityResults.filter(Boolean).length;
      if (succeeded === 0) {
        // Fallback to MP4 video scrubbing only if WebP frames are genuinely missing
        setUseVideoFallback(true);
        setIsInitialReady(true);
        return;
      }

      setIsInitialReady(true);

      // Phase 2: ALWAYS stream remaining frames so 144Hz scroll playback is silky everywhere
      const remaining: number[] = [];
      for (let i = 1; i <= totalFrames; i += 1) {
        if (!prioritySet.has(i)) {
          remaining.push(i);
        }
      }

      // Keep background decoding light on mobile so touch interactions stay snappy
      const effectiveBatchSize = window.innerWidth < 768 ? Math.min(8, batchSize) : batchSize;
      for (let idx = 0; idx < remaining.length; idx += effectiveBatchSize) {
        if (cancelled) return;
        const batch = remaining.slice(idx, idx + effectiveBatchSize);
        await Promise.all(batch.map(loadSingleFrame));
      }

      if (!cancelled) {
        setLoadedCount(loadedSet.size);
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [batchSize, priorityFrameCount, totalFrames]);

  const getBestAvailableFrame = useCallback(
    (frameNumber: number): HTMLImageElement | null => {
      const target = Math.max(1, Math.min(totalFrames, Math.round(frameNumber)));
      const exact = framesRef.current.get(target);
      if (exact) return exact;

      // Nearest already-loaded frame prevents blank flashes while caching
      for (let offset = 1; offset <= totalFrames; offset += 1) {
        const backward = framesRef.current.get(target - offset);
        if (backward) return backward;
        const forward = framesRef.current.get(target + offset);
        if (forward) return forward;
      }
      return null;
    },
    [totalFrames],
  );

  return {
    loadedCount,
    totalFrames,
    progress: totalFrames > 0 ? loadedCount / totalFrames : 0,
    isInitialReady,
    useVideoFallback,
    osPrefersReducedMotion,
    getBestAvailableFrame,
  };
}
