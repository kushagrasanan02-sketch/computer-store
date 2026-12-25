import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Compass, Pause, Play, RotateCcw, Wind } from 'lucide-react';
import {
  ASSEMBLY_STAGES,
  CATEGORY_LABELS,
  FRAME_SEQUENCE_CONFIG,
  getStageById,
} from '../data/assemblyStages';
import type { ScrollFramesState } from '../hooks/useScrollFrames';
import type {
  AssemblyStageConfig,
  BuildItemSelection,
  BuildState,
  CategoryId,
} from '../types/hardware';
import { formatInr } from '../utils/pricing';
import { BlueprintOverlay } from './BlueprintOverlay';

export interface AssemblyCanvasHandle {
  /** Direct 144Hz imperative draw — bypasses React re-renders for zero-jank interpolation */
  renderAtFrame: (floatFrame: number, blueprintProgress: number, globalProgress: number) => void;
}

interface AssemblyCanvasProps {
  canvasHandleRef: React.RefObject<AssemblyCanvasHandle | null>;
  framesState: ScrollFramesState;
  displayFrameLabel: number;
  activeStage: AssemblyStageConfig;
  build: BuildState;
  selectedForStage?: BuildItemSelection;
  staticMode: boolean;
  onToggleStaticMode: () => void;
  onScrubFrame: (frame: number) => void;
  onWheelDelta: (deltaY: number) => void;
  onRestart: () => void;
  onSelectStage: (index: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  compactMobile?: boolean;
}

/**
 * Computes fluid spatial camera zoom & pan anchored to stage milestones.
 * Runs exclusively on the GPU compositor via translate3d + scale.
 */
function getCameraTransform(floatFrame: number, staticMode: boolean): string {
  if (staticMode) return 'translate3d(0, 0, 0) scale(1)';

  const anchors: Array<{ f: number; s: number; x: number; y: number }> = [
    { f: 1, s: 1.0, x: 0, y: 0 }, // Wide cabinet
    { f: 22, s: 1.03, x: 0, y: 0 },
    { f: 40, s: 1.05, x: -0.3, y: 0.2 }, // Transition toward motherboard
    { f: 65, s: 1.08, x: -0.8, y: 0.6 }, // Motherboard seating
    { f: 84, s: 1.18, x: 0.6, y: 3.1 }, // CPU socket deep focus
    { f: 90, s: 1.16, x: 0.6, y: 2.8 },
    { f: 112, s: 1.08, x: 1.0, y: 0.8 }, // NVMe SSD macro
    { f: 152, s: 1.09, x: -1.8, y: 1.3 }, // RAM dual-channel
    { f: 196, s: 1.04, x: 0.2, y: 1.0 }, // AIO liquid cooler
    { f: 223, s: 1.12, x: 1.2, y: -3.4 }, // PSU lower chamber
    { f: 262, s: 1.05, x: 0.2, y: -0.5 }, // GPU installation
    { f: 304, s: 1.02, x: 0, y: 0 }, // Case fans pull wide
    { f: 330, s: 1.05, x: 0, y: 0 }, // Final RGB reveal push
  ];

  let prev = anchors[0];
  let next = anchors[anchors.length - 1];
  for (let i = 0; i < anchors.length - 1; i += 1) {
    if (floatFrame >= anchors[i].f && floatFrame <= anchors[i + 1].f) {
      prev = anchors[i];
      next = anchors[i + 1];
      break;
    }
  }

  const span = Math.max(1, next.f - prev.f);
  const rawT = Math.max(0, Math.min(1, (floatFrame - prev.f) / span));
  const t = rawT * rawT * (3 - 2 * rawT);

  const s = prev.s + (next.s - prev.s) * t;
  const x = prev.x + (next.x - prev.x) * t;
  const y = prev.y + (next.y - prev.y) * t;

  return `translate3d(${x.toFixed(2)}%, ${y.toFixed(2)}%, 0) scale(${s.toFixed(4)})`;
}

export function AssemblyCanvas({
  canvasHandleRef,
  framesState,
  displayFrameLabel,
  activeStage,
  build,
  selectedForStage,
  staticMode,
  onToggleStaticMode,
  onScrubFrame,
  onWheelDelta,
  onRestart,
  onSelectStage,
  isPlaying,
  onTogglePlay,
  compactMobile = false,
}: AssemblyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraLayerRef = useRef<HTMLDivElement | null>(null);
  const blueprintSvgRef = useRef<SVGSVGElement | null>(null);
  const blueprintBoxRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scrubberProgressRef = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef({ width: 960, height: 540 });
  const lastFloatFrameRef = useRef<number>(displayFrameLabel);

  const [showBlueprint, setShowBlueprint] = useState(true);

  const {
    totalFrames,
    isInitialReady,
    loadedCount,
    progress,
    useVideoFallback,
    getBestAvailableFrame,
  } = framesState;

  const fallbackVideoClip = FRAME_SEQUENCE_CONFIG.fallbackVideoClips.find((clip) =>
    (clip.stageIds as readonly string[]).includes(activeStage.id),
  );

  // Lock blueprint SVG overlay pixel-for-pixel onto the rendered 16:9 canvas image rect
  const syncBlueprintRect = useCallback(() => {
    const box = blueprintBoxRef.current;
    if (!box) return;
    const { width, height } = sizeRef.current;
    if (width <= 0 || height <= 0) return;

    const imgRatio = FRAME_SEQUENCE_CONFIG.width / FRAME_SEQUENCE_CONFIG.height;
    const containerRatio = width / height;
    let renderW = width;
    let renderH = height;
    let left = 0;
    let top = 0;

    if (containerRatio > imgRatio) {
      renderH = height;
      renderW = renderH * imgRatio;
      left = (width - renderW) / 2;
    } else {
      renderW = width;
      renderH = renderW / imgRatio;
      top = (height - renderH) / 2;
    }

    box.style.width = `${renderW}px`;
    box.style.height = `${renderH}px`;
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }, []);

  /**
   * 144Hz direct Canvas 2D draw with optical sub-frame cross-fade blending,
   * GPU camera focal zoom, and SVG blueprint line progression.
   */
  const drawAtFloatFrame = useCallback(
    (floatFrame: number, blueprintProgress: number, globalProgress: number) => {
      const clampedFrame = Math.max(1, Math.min(totalFrames, floatFrame));
      lastFloatFrameRef.current = clampedFrame;

      if (cameraLayerRef.current) {
        cameraLayerRef.current.style.transform = getCameraTransform(clampedFrame, staticMode);
      }

      if (blueprintSvgRef.current) {
        const bp = staticMode ? 1 : Math.max(0, Math.min(1, blueprintProgress));
        blueprintSvgRef.current.style.setProperty('--bp-p', bp.toFixed(3));
      }

      if (scrubberProgressRef.current) {
        scrubberProgressRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, globalProgress)).toFixed(4)})`;
      }

      if (useVideoFallback) {
        if (
          videoRef.current &&
          Number.isFinite(videoRef.current.duration) &&
          videoRef.current.duration > 0
        ) {
          const stageLen = Math.max(1, activeStage.endFrame - activeStage.startFrame);
          const localProgress = Math.max(
            0,
            Math.min(1, (clampedFrame - activeStage.startFrame) / stageLen),
          );
          videoRef.current.currentTime = localProgress * videoRef.current.duration;
        }
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const { width, height } = sizeRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const drawW = Math.max(1, Math.round(width * dpr));
      const drawH = Math.max(1, Math.round(height * dpr));

      if (canvas.width !== drawW || canvas.height !== drawH) {
        canvas.width = drawW;
        canvas.height = drawH;
      }

      const targetBase = staticMode ? activeStage.posterFrame : Math.floor(clampedFrame);
      const targetNext = staticMode
        ? activeStage.posterFrame
        : Math.min(totalFrames, targetBase + 1);
      const frac = staticMode ? 0 : clampedFrame - targetBase;

      const imgBase = getBestAvailableFrame(targetBase);
      if (!imgBase || !imgBase.complete || imgBase.naturalWidth === 0) return;

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#08090D';
      ctx.fillRect(0, 0, drawW, drawH);

      const imgRatio = imgBase.naturalWidth / imgBase.naturalHeight;
      const canvasRatio = drawW / drawH;
      let renderW = drawW;
      let renderH = drawH;
      let offsetX = 0;
      let offsetY = 0;

      if (canvasRatio > imgRatio) {
        renderH = drawH;
        renderW = renderH * imgRatio;
        offsetX = (drawW - renderW) / 2;
      } else {
        renderW = drawW;
        renderH = renderW / imgRatio;
        offsetY = (drawH - renderH) / 2;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(imgBase, offsetX, offsetY, renderW, renderH);

      // Sub-frame optical cross-fade for buttery 144Hz scrubbing
      if (!staticMode && frac > 0.01 && targetNext !== targetBase) {
        const imgNext = getBestAvailableFrame(targetNext);
        if (imgNext && imgNext !== imgBase && imgNext.complete && imgNext.naturalWidth > 0) {
          ctx.globalAlpha = Math.max(0, Math.min(1, frac));
          ctx.drawImage(imgNext, offsetX, offsetY, renderW, renderH);
          ctx.globalAlpha = 1;
        }
      }
    },
    [
      activeStage.endFrame,
      activeStage.posterFrame,
      activeStage.startFrame,
      getBestAvailableFrame,
      staticMode,
      totalFrames,
      useVideoFallback,
    ],
  );

  useImperativeHandle(
    canvasHandleRef,
    () => ({
      renderAtFrame: drawAtFloatFrame,
    }),
    [drawAtFloatFrame],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        sizeRef.current = { width: rect.width, height: rect.height };
        syncBlueprintRect();
        const gp = (lastFloatFrameRef.current - 1) / Math.max(1, totalFrames - 1);
        drawAtFloatFrame(lastFloatFrameRef.current, 1, gp);
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [drawAtFloatFrame, syncBlueprintRect, totalFrames]);

  useEffect(() => {
    if (isInitialReady || loadedCount > 0) {
      const gp = (lastFloatFrameRef.current - 1) / Math.max(1, totalFrames - 1);
      drawAtFloatFrame(lastFloatFrameRef.current, 1, gp);
    }
  }, [drawAtFloatFrame, isInitialReady, loadedCount, totalFrames]);

  const lastTouchXRef = useRef<number | null>(null);
  const lastTouchYRef = useRef<number | null>(null);
  const touchAxisRef = useRef<'none' | 'x' | 'y'>('none');

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Allow wheel scrolling directly over the canvas viewport to scrub fluidly at any viewport height
    if (!staticMode && Math.abs(e.deltaY) > 0) {
      onWheelDelta(e.deltaY);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (staticMode || e.touches.length !== 1) return;
    lastTouchXRef.current = e.touches[0].clientX;
    lastTouchYRef.current = e.touches[0].clientY;
    touchAxisRef.current = 'none';
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (staticMode || e.touches.length !== 1) return;
    if (lastTouchXRef.current === null || lastTouchYRef.current === null) return;

    const dx = e.touches[0].clientX - lastTouchXRef.current;
    const dy = e.touches[0].clientY - lastTouchYRef.current;

    if (touchAxisRef.current === 'none') {
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        touchAxisRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
    }

    if (touchAxisRef.current === 'x') {
      lastTouchXRef.current = e.touches[0].clientX;
      lastTouchYRef.current = e.touches[0].clientY;
      // Rightward swipe advances frames forward; leftward reverses smoothly
      onWheelDelta(dx * 2.2);
    }
  };

  const handleTouchEnd = () => {
    lastTouchXRef.current = null;
    lastTouchYRef.current = null;
    touchAxisRef.current = 'none';
  };

  const sequenceProgressPct = Math.round(
    ((Math.max(1, Math.min(totalFrames, displayFrameLabel)) - 1) / (totalFrames - 1)) * 100,
  );
  const loadingPct = Math.round(progress * 100);
  const isStillLoading = !useVideoFallback && loadedCount < totalFrames;
  const stageByIdLabel = getStageById(activeStage.id);
  const isHardwareStep = activeStage.id !== 'summary';

  return (
    <div className={`flex h-full w-full flex-col bg-[#08090D] ${staticMode ? 'motion-static' : ''}`}>
      {/* Main cinematic stage viewport */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`relative w-full touch-pan-y overflow-hidden bg-[#08090D] ${
          compactMobile ? 'aspect-video' : 'aspect-video lg:aspect-auto lg:flex-1 lg:min-h-[280px]'
        }`}
      >
        {/* Ambient radial depth glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(68,138,255,0.16)_0%,rgba(139,92,246,0.06)_42%,rgba(8,9,13,0)_74%)]"
        />

        {/* GPU camera layer wrapping canvas + pixel-locked blueprint SVG */}
        <div
          ref={cameraLayerRef}
          className="relative z-10 h-full w-full will-change-transform"
          style={{ transform: 'translate3d(0, 0, 0) scale(1)' }}
        >
          {useVideoFallback && fallbackVideoClip ? (
            <video
              ref={videoRef}
              src={fallbackVideoClip.src}
              muted
              playsInline
              preload="auto"
              className="h-full w-full object-contain"
            />
          ) : (
            <canvas
              ref={canvasRef}
              aria-label={`Assembly visualization showing stage ${activeStage.stageNumber}: ${activeStage.title}`}
              className="block h-full w-full"
            />
          )}

          {/* Pixel-locked 16:9 SVG engineering blueprint overlay */}
          <div
            ref={blueprintBoxRef}
            aria-hidden="true"
            className="pointer-events-none absolute z-20"
          >
            <BlueprintOverlay
              stage={activeStage}
              build={build}
              svgRef={blueprintSvgRef}
              visible={showBlueprint && activeStage.id !== 'summary'}
            />
          </div>
        </div>

        {/* Initial loading curtain */}
        {!isInitialReady && !useVideoFallback && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#08090D]">
            <div className="h-[2px] w-44 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#448AFF] transition-all duration-200"
                style={{ width: `${Math.max(12, loadingPct)}%` }}
              />
            </div>
            <p className="text-xs text-[#9CA3AF]">Preparing assembly visualization…</p>
          </div>
        )}

        {/* Top & bottom scrims for crisp readability */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-28 bg-gradient-to-b from-[#08090D]/85 via-[#08090D]/30 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-32 bg-gradient-to-t from-[#08090D]/92 via-[#08090D]/45 to-transparent"
        />

        {/* Editorial top chapter heading + controls */}
        <div className="absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 px-4 pt-3.5 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[#9CA3AF]">
              <span>Assembly visualization</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#7CB0FF]">
                {String(activeStage.stageNumber).padStart(2, '0')} / {ASSEMBLY_STAGES.length}
              </span>
            </div>
            <h2
              key={stageByIdLabel.id}
              className="animate-chapter-reveal mt-0.5 truncate font-display text-xl font-semibold tracking-tight text-[#F5F7FF] sm:text-3xl"
            >
              {stageByIdLabel.title}
            </h2>
            {!compactMobile && (
              <p
                key={`sub-${stageByIdLabel.id}`}
                className="animate-chapter-reveal mt-0.5 hidden text-xs text-[#9CA3AF] sm:block"
              >
                {activeStage.sourceClipNote}
                {activeStage.isFocusHold ? ' · Detail hold view' : ''}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleStaticMode}
              aria-pressed={!staticMode}
              title={staticMode ? 'Enable smooth scroll motion' : 'Switch to static previews'}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur transition-colors whitespace-nowrap ${
                !staticMode
                  ? 'border-[#448AFF]/50 bg-[#448AFF]/15 text-[#7CB0FF]'
                  : 'border-white/12 bg-[#11131A]/80 text-[#9CA3AF] hover:text-[#F5F7FF]'
              }`}
            >
              <Wind className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{staticMode ? 'Static' : 'Smooth'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBlueprint((prev) => !prev)}
              aria-pressed={showBlueprint}
              title={showBlueprint ? 'Hide technical overlay' : 'Show technical overlay'}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur transition-colors whitespace-nowrap ${
                showBlueprint
                  ? 'border-[#448AFF]/50 bg-[#448AFF]/15 text-[#7CB0FF]'
                  : 'border-white/12 bg-[#11131A]/80 text-[#9CA3AF] hover:text-[#F5F7FF]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Blueprint</span>
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause assembly preview' : 'Play assembly preview'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-[#11131A]/80 text-[#F5F7FF] backdrop-blur transition-colors hover:border-[#448AFF]/60 hover:text-[#448AFF]"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onRestart}
              aria-label="Restart assembly animation"
              title="Restart animation"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#11131A]/80 px-2.5 text-xs font-medium text-[#F5F7FF] backdrop-blur transition-colors hover:border-[#448AFF]/60 hover:text-[#448AFF] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          </div>
        </div>

        {/* Bottom overlay: Exact selected hardware readout */}
        <div className="absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-4 px-4 pb-3.5 sm:px-6 sm:pb-4">
          <div className="min-w-0 max-w-md">
            {isHardwareStep ? (
              selectedForStage ? (
                <div className="min-w-0">
                  <div className="text-[11px] text-[#9CA3AF]">
                    Selected {CATEGORY_LABELS[activeStage.id as CategoryId]}
                  </div>
                  <div className="truncate text-sm font-semibold text-[#F5F7FF]">
                    {selectedForStage.product.brand} {selectedForStage.product.model}
                    {selectedForStage.quantity > 1 ? ` ×${selectedForStage.quantity}` : ''}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9CA3AF] tabular-nums">
                    <span className="font-mono text-[#F5F7FF]">
                      {formatInr(selectedForStage.product.priceInr * selectedForStage.quantity)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{selectedForStage.product.shortSpec}</span>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Selected part</div>
                  <div className="text-xs font-medium text-[#D1D5DB]">
                    No {activeStage.shortLabel.toLowerCase()} chosen yet
                    {activeStage.optional ? ' (optional)' : ''}
                  </div>
                </div>
              )
            ) : (
              <div>
                <div className="text-[11px] text-[#9CA3AF]">Showcase complete</div>
                <div className="text-sm font-semibold text-[#F5F7FF]">
                  Final illuminated assembly preview
                </div>
              </div>
            )}
          </div>

          <div className="hidden shrink-0 text-right sm:block">
            <div className="font-mono text-xs tabular-nums text-[#F5F7FF]">
              {sequenceProgressPct}%
            </div>
            <div className="text-[11px] text-[#9CA3AF] tabular-nums">
              Frame {Math.round(displayFrameLabel)} / {totalFrames}
            </div>
          </div>
        </div>
      </div>

      {/* Minimal scrub timeline + GPU-smooth fill bar */}
      <div className="border-t border-white/8 bg-[#11131A]/80 px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="flex flex-col gap-1.5">
          <div className="relative flex h-8 items-center lg:h-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 left-0 top-1/2 h-[4px] -translate-y-1/2 overflow-hidden rounded-full bg-white/8"
            >
              <div
                ref={scrubberProgressRef}
                className="h-full w-full origin-left bg-gradient-to-r from-[#448AFF] to-[#8B5CF6] will-change-transform"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>

            <input
              type="range"
              min={1}
              max={totalFrames}
              step={1}
              value={Math.round(displayFrameLabel)}
              onChange={(e) => onScrubFrame(Number(e.target.value))}
              aria-label="Scrub assembly timeline"
              className="assembly-scrubber relative z-10 h-full w-full"
            />
          </div>

          <div className="hidden items-center justify-between gap-1 sm:flex">
            {ASSEMBLY_STAGES.map((stage, idx) => {
              const isActive = stage.id === activeStage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => onSelectStage(idx)}
                  className={`truncate text-[10px] font-medium transition-colors whitespace-nowrap ${
                    isActive ? 'text-[#7CB0FF]' : 'text-[#9CA3AF] hover:text-[#F5F7FF]'
                  }`}
                  title={`Jump to ${stage.title}`}
                >
                  {stage.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between gap-3 text-[11px] text-[#9CA3AF]">
          <span className="truncate lg:hidden">
            Swipe video or drag slider to animate
          </span>
          <span className="hidden truncate lg:inline">
            Scroll anywhere over the scene or page to animate · Fixed showcase; selected parts shown separately.
          </span>
          {isStillLoading && (
            <div className="flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums">
              <div className="h-1 w-16 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#448AFF] transition-all duration-150"
                  style={{ width: `${loadingPct}%` }}
                />
              </div>
              <span className="font-mono text-[10px]">{loadingPct}% cached</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
