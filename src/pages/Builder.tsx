import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AssemblyCanvas, type AssemblyCanvasHandle } from '../components/AssemblyCanvas';
import { BuilderLayout } from '../components/BuilderLayout';
import { BuildSummary } from '../components/BuildSummary';
import { ChapterRail } from '../components/ChapterRail';
import { ComponentSelector } from '../components/ComponentSelector';
import { StageProgress } from '../components/StageProgress';
import {
  ASSEMBLY_STAGES,
  FRAME_SEQUENCE_CONFIG,
  getProgressForStage,
  getStageForFrame,
} from '../data/assemblyStages';
import { useScrollFrames } from '../hooks/useScrollFrames';
import type {
  BuildState,
  CategoryId,
  FullBuildCompatibility,
  HardwareProduct,
} from '../types/hardware';
import { formatInr } from '../utils/pricing';

gsap.registerPlugin(ScrollTrigger);

interface BuilderProps {
  build: BuildState;
  activeBuildName: string;
  totalInr: number;
  compatibility: FullBuildCompatibility;
  completedCategories: CategoryId[];
  remainingCategories: CategoryId[];
  onSelectProduct: (product: HardwareProduct) => void;
  onUpdateQuantity: (category: CategoryId, quantity: number) => void;
  onRemoveProduct: (category: CategoryId) => void;
  onResetBuild: () => void;
  onSaveBuild: (name: string) => void;
  onOpenSavedBuilds: () => void;
  onOpenReview: () => void;
  initialStageIndex?: number;
}

/**
 * Computes eased blueprint line-draw progress (0 -> 1) within a given stage window.
 */
function computeBlueprintProgress(floatFrame: number): number {
  const stage = getStageForFrame(floatFrame);
  const span = Math.max(1, stage.endFrame - stage.startFrame);
  const t = Math.max(0, Math.min(1, (floatFrame - stage.startFrame) / span));
  if (t < 0.36) {
    const u = t / 0.36;
    return 1 - Math.pow(1 - u, 3);
  }
  if (t > 0.9) {
    const u = (1 - t) / 0.1;
    return Math.max(0.2, u);
  }
  return 1;
}

export function Builder({
  build,
  activeBuildName,
  totalInr,
  compatibility,
  completedCategories,
  remainingCategories,
  onSelectProduct,
  onUpdateQuantity,
  onRemoveProduct,
  onResetBuild,
  onSaveBuild,
  onOpenSavedBuilds,
  onOpenReview,
  initialStageIndex = 0,
}: BuilderProps) {
  const framesState = useScrollFrames();
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const canvasHandleRef = useRef<AssemblyCanvasHandle | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  // Smooth motion is ON by default so 144Hz inertial animation works immediately everywhere.
  // Users can still switch to Static mode explicitly via the Smooth/Static toolbar button.
  const [staticMode, setStaticMode] = useState(false);
  const staticModeRef = useRef(staticMode);
  useEffect(() => {
    staticModeRef.current = staticMode;
  }, [staticMode]);

  // 144Hz delta-time inertial smoothing refs (zero React re-renders per tick!)
  const startFrame = ASSEMBLY_STAGES[initialStageIndex]?.startFrame ?? 1;
  const targetFrameRef = useRef<number>(startFrame);
  const displayFrameRef = useRef<number>(startFrame);
  const activeStageRef = useRef<number>(initialStageIndex);
  const isPlayingRef = useRef<boolean>(false);
  const lastHudSyncRef = useRef<number>(0);

  const [displayFrameLabel, setDisplayFrameLabel] = useState<number>(startFrame);
  const [activeStageIndex, setActiveStageIndex] = useState<number>(initialStageIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);

  const activeStage = ASSEMBLY_STAGES[activeStageIndex] ?? ASSEMBLY_STAGES[0];
  const selectedForStage =
    activeStage.id === 'summary' ? undefined : build[activeStage.id as CategoryId];

  const stopPlayback = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
  }, []);

  /**
   * Dedicated 144Hz+ delta-time exponential damping loop:
   * alpha = 1 - exp(-lambda * dt) ensures mathematically identical fluid glide
   * across 60Hz, 120Hz, 144Hz, and 240Hz monitors with zero frame stepping.
   */
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (isPlayingRef.current) {
        const playbackFps = 18;
        const nextTarget = targetFrameRef.current + playbackFps * dt;
        if (nextTarget >= FRAME_SEQUENCE_CONFIG.totalFrames) {
          targetFrameRef.current = FRAME_SEQUENCE_CONFIG.totalFrames;
          isPlayingRef.current = false;
          setIsPlaying(false);
        } else {
          targetFrameRef.current = nextTarget;
        }
      }

      if (staticModeRef.current) {
        displayFrameRef.current = targetFrameRef.current;
      } else {
        // Silky, weighted momentum feel (slightly brisker during active playback)
        const lambda = isPlayingRef.current ? 15 : 6.8;
        const alpha = 1 - Math.exp(-lambda * dt);
        const diff = targetFrameRef.current - displayFrameRef.current;
        if (Math.abs(diff) < 0.004) {
          displayFrameRef.current = targetFrameRef.current;
        } else {
          displayFrameRef.current += diff * alpha;
        }
      }

      const currentFloat = displayFrameRef.current;
      const globalProgress = (currentFloat - 1) / Math.max(1, FRAME_SEQUENCE_CONFIG.totalFrames - 1);
      const bpProgress = computeBlueprintProgress(currentFloat);

      canvasHandleRef.current?.renderAtFrame(currentFloat, bpProgress, globalProgress);

      if (railFillRef.current) {
        railFillRef.current.style.transform = `translateX(-50%) scaleY(${Math.max(0, Math.min(1, globalProgress)).toFixed(4)})`;
      }

      const stage = getStageForFrame(Math.round(currentFloat));
      const nextStageIdx = stage.stageNumber - 1;
      if (nextStageIdx !== activeStageRef.current) {
        activeStageRef.current = nextStageIdx;
        setActiveStageIndex(nextStageIdx);
      }

      if (now - lastHudSyncRef.current > 60) {
        lastHudSyncRef.current = now;
        const rounded = Math.round(currentFloat);
        setDisplayFrameLabel((prev) => (prev === rounded ? prev : rounded));
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // GSAP ScrollTrigger links native desktop page scroll directly into our 144Hz target ref
  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(min-width: 1024px)', () => {
      const triggerEl = scrollTrackRef.current;
      if (!triggerEl) return;

      const st = ScrollTrigger.create({
        trigger: triggerEl,
        start: 'top 64px',
        end: 'bottom bottom',
        scrub: false,
        onUpdate: (self) => {
          if (staticModeRef.current) return;
          stopPlayback();
          targetFrameRef.current = Math.max(
            1,
            Math.min(
              FRAME_SEQUENCE_CONFIG.totalFrames,
              1 + self.progress * (FRAME_SEQUENCE_CONFIG.totalFrames - 1),
            ),
          );
        },
      });

      scrollTriggerRef.current = st;

      return () => {
        st.kill();
        scrollTriggerRef.current = null;
      };
    });

    return () => {
      mm.revert();
    };
  }, [stopPlayback]);

  // Smooth jump to any stage: updates target frame so the 144Hz loop glides smoothly across ALL intermediate frames
  const goToStage = useCallback(
    (index: number) => {
      stopPlayback();
      const clampedIdx = Math.max(0, Math.min(ASSEMBLY_STAGES.length - 1, index));
      const stage = ASSEMBLY_STAGES[clampedIdx];

      const targetFrame = staticModeRef.current
        ? stage.posterFrame
        : stage.startFrame + (stage.endFrame - stage.startFrame) * 0.72;

      targetFrameRef.current = targetFrame;

      if (staticModeRef.current) {
        displayFrameRef.current = targetFrame;
        activeStageRef.current = clampedIdx;
        setActiveStageIndex(clampedIdx);
        setDisplayFrameLabel(Math.round(targetFrame));
      }

      // Keep desktop window scroll aligned instantly so our 144Hz canvas damper owns the entire smooth glide
      const st = scrollTriggerRef.current;
      if (st && window.innerWidth >= 1024) {
        const progress = getProgressForStage(clampedIdx);
        window.scrollTo({
          top: st.start + progress * (st.end - st.start),
          behavior: 'auto',
        });
      }
    },
    [stopPlayback],
  );

  // Direct wheel nudge when ScrollTrigger isn't active (e.g. tablet/compact viewports)
  const handleWheelDelta = useCallback(
    (deltaY: number) => {
      if (staticModeRef.current) return;
      // On desktop, native window scroll feeds ScrollTrigger -> 144Hz damper cleanly with zero double-step
      if (scrollTriggerRef.current && window.innerWidth >= 1024) return;
      stopPlayback();
      const next = Math.max(
        1,
        Math.min(FRAME_SEQUENCE_CONFIG.totalFrames, targetFrameRef.current + deltaY * 0.14),
      );
      targetFrameRef.current = next;
    },
    [stopPlayback],
  );

  // Manual timeline scrubber drag
  const handleScrubFrame = useCallback(
    (frame: number) => {
      stopPlayback();
      const clamped = Math.max(1, Math.min(FRAME_SEQUENCE_CONFIG.totalFrames, Math.round(frame)));
      targetFrameRef.current = clamped;
      setDisplayFrameLabel(clamped);

      const st = scrollTriggerRef.current;
      if (st && window.innerWidth >= 1024) {
        const progress = (clamped - 1) / (FRAME_SEQUENCE_CONFIG.totalFrames - 1);
        window.scrollTo({ top: st.start + progress * (st.end - st.start), behavior: 'auto' });
      }
    },
    [stopPlayback],
  );

  const handleRestart = useCallback(() => {
    stopPlayback();
    targetFrameRef.current = 1;
    setDisplayFrameLabel(1);
    const st = scrollTriggerRef.current;
    if (st && window.innerWidth >= 1024) {
      window.scrollTo({ top: st.start, behavior: 'auto' });
    }
  }, [stopPlayback]);

  const togglePlay = useCallback(() => {
    if (staticModeRef.current) {
      setStaticMode(false);
    }
    if (isPlayingRef.current) {
      stopPlayback();
      return;
    }
    if (targetFrameRef.current >= FRAME_SEQUENCE_CONFIG.totalFrames - 1) {
      targetFrameRef.current = 1;
      displayFrameRef.current = 1;
      setDisplayFrameLabel(1);
    }
    isPlayingRef.current = true;
    setIsPlaying(true);
  }, [stopPlayback]);

  const handlePrevious = () => goToStage(activeStageIndex - 1);
  const handleNext = () => {
    if (activeStageIndex >= ASSEMBLY_STAGES.length - 1) {
      onOpenReview();
    } else {
      goToStage(activeStageIndex + 1);
    }
  };

  return (
    <div className="relative flex flex-col bg-[#08090D]">
      {/* Right-edge minimal vertical chapter rail */}
      <ChapterRail
        activeStageIndex={activeStageIndex}
        progressFillRef={railFillRef}
        onSelectStage={goToStage}
      />

      {/* Tall desktop ScrollTrigger runway driving buttery 144Hz frame progression */}
      <div ref={scrollTrackRef} className="relative w-full lg:h-[480vh]">
        <div className="w-full lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)]">
          <BuilderLayout
            stageBar={
              <StageProgress
                activeStageIndex={activeStageIndex}
                build={build}
                categoryStatus={compatibility.categoryStatus}
                onSelectStage={goToStage}
              />
            }
            leftPanel={
              <ComponentSelector
                stage={activeStage}
                stageIndex={activeStageIndex}
                build={build}
                compatibility={compatibility}
                onSelectProduct={onSelectProduct}
                onUpdateQuantity={onUpdateQuantity}
                onRemoveProduct={onRemoveProduct}
                onPrevious={handlePrevious}
                onNext={handleNext}
                onOpenReview={onOpenReview}
              />
            }
            rightPanel={
              <AssemblyCanvas
                canvasHandleRef={canvasHandleRef}
                framesState={framesState}
                displayFrameLabel={displayFrameLabel}
                activeStage={activeStage}
                build={build}
                selectedForStage={selectedForStage}
                staticMode={staticMode}
                onToggleStaticMode={() => {
                  stopPlayback();
                  setStaticMode((prev) => !prev);
                }}
                onScrubFrame={handleScrubFrame}
                onWheelDelta={handleWheelDelta}
                onRestart={handleRestart}
                onSelectStage={goToStage}
                isPlaying={isPlaying}
                onTogglePlay={togglePlay}
              />
            }
            mobileFooter={
              <div className="flex h-full items-center justify-between gap-3 px-4">
                <div className="min-w-0">
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#F5F7FF]">
                    {formatInr(totalInr)}
                  </div>
                  <div className="truncate text-[11px] text-[#9CA3AF]">
                    {completedCategories.length}/9 selected · ~{compatibility.estimatedWattage}W
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevious}
                    disabled={activeStageIndex === 0}
                    aria-label="Previous step"
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-[#F5F7FF] disabled:opacity-35"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#448AFF] px-4 text-xs font-semibold text-[#08090D] whitespace-nowrap"
                  >
                    <span>
                      {activeStageIndex >= ASSEMBLY_STAGES.length - 1 ? 'Review' : 'Next'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            }
          />
        </div>
      </div>

      {/* Collapsible live build summary */}
      <BuildSummary
        isOpen={isSummaryOpen}
        onToggleOpen={() => setIsSummaryOpen((prev) => !prev)}
        build={build}
        buildName={activeBuildName}
        totalInr={totalInr}
        compatibility={compatibility}
        completedCategories={completedCategories}
        remainingCategories={remainingCategories}
        onEditCategory={(idx) => {
          goToStage(idx);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onRemoveCategory={onRemoveProduct}
        onResetBuild={onResetBuild}
        onSaveBuild={onSaveBuild}
        onOpenSavedBuilds={onOpenSavedBuilds}
        onOpenReview={onOpenReview}
      />
    </div>
  );
}
