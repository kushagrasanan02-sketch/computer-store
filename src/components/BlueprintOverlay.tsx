import { useMemo } from 'react';
import type { AssemblyStageConfig, BuildState } from '../types/hardware';

interface BlueprintOverlayProps {
  stage: AssemblyStageConfig;
  build: BuildState;
  /** Live DOM-ref callback populates stroke progress (0..1) via --bp-p without React re-renders */
  svgRef: React.RefObject<SVGSVGElement | null>;
  visible: boolean;
}

/**
 * Architectural SVG line-art engineering overlay anchored to the 16:9 (960x540)
 * rendered frame coordinate space. Inspired by editorial spatial storytelling,
 * line lengths animate directly via CSS custom property `--bp-p` (0 -> 1) at 144Hz
 * on the compositor/SVG layer with zero React re-render overhead.
 */
export function BlueprintOverlay({ stage, build, svgRef, visible }: BlueprintOverlayProps) {
  const labels = useMemo(() => {
    const cab = build.cabinet?.product;
    const mobo = build.motherboard?.product;
    const cpu = build.cpu?.product;
    const ssd = build.storage?.product;
    const ram = build.ram?.product;
    const cooler = build.cooler?.product;
    const psu = build.psu?.product;
    const gpu = build.gpu?.product;
    const fans = build.fans?.product;

    return {
      cabGpu: cab ? `MAX GPU ${cab.specs.maxGpuLengthMm}mm` : 'CHASSIS CLEARANCE',
      cabRad: cab
        ? `RAD ${Math.max(...cab.specs.radiatorSupportMm)}mm`
        : 'TOP RADIATOR BAY',
      cabFf: cab ? cab.specs.formFactors.join(' / ') : 'ATX · mATX · ITX',
      moboTitle: mobo ? `${mobo.specs.formFactor} · ${mobo.specs.socket}` : 'ATX STANDOFF GRID',
      moboChipset: mobo ? `${mobo.specs.chipset} · ${mobo.specs.ramGeneration}` : 'MAINBOARD BAY',
      cpuTitle: cpu ? `${cpu.specs.cores}C / ${cpu.specs.threads}T` : 'CPU SOCKET',
      cpuSub: cpu ? `${cpu.specs.socket} · ${cpu.specs.tdpWatts}W TDP` : 'ZERO-FORCE MOUNT',
      ssdTitle: ssd ? `${ssd.specs.interface}` : 'M.2 2280 LANE',
      ssdSub: ssd ? `${(ssd.specs.readSpeedMb / 1000).toFixed(1)} GB/s READ` : '80mm NVMe MOUNT',
      ramTitle: ram ? `${ram.specs.generation} · ${ram.specs.speedMt} MT/s` : 'DUAL-CHANNEL DIMM',
      ramSub: ram ? `${ram.specs.capacityGb * (build.ram?.quantity ?? 1)}GB · ${ram.specs.casLatency}` : 'SLOTS A2 / B2',
      coolerTitle: cooler
        ? cooler.specs.type === 'AIO'
          ? `${cooler.specs.radiatorSizeMm}mm AIO LOOP`
          : `${cooler.specs.heightMm}mm AIR TOWER`
        : 'THERMAL LOOP',
      coolerSub: cooler ? `UP TO ${cooler.specs.maxTdpRatingWatts}W TDP` : 'TOP EXHAUST MOUNT',
      psuTitle: psu ? `${psu.specs.wattage}W · ${psu.specs.efficiencyRating}` : 'PSU SHROUD BAY',
      psuSub: psu
        ? psu.specs.atx30Native12Vhpwr
          ? 'NATIVE 12VHPWR'
          : `${psu.specs.pcie8PinCount}× 8-PIN PCIE`
        : 'LOWER CHAMBER',
      gpuTitle: gpu ? `${gpu.specs.lengthMm}mm · ${gpu.specs.thicknessSlots} SLOT` : 'PCIE ×16 SPAN',
      gpuSub: gpu ? `${gpu.specs.vramGb}GB ${gpu.specs.vramType} · ${gpu.specs.tdpWatts}W` : 'GPU CLEARANCE',
      fansTitle: fans
        ? `${fans.specs.sizeMm}mm × ${(fans.specs.packQuantity) * (build.fans?.quantity ?? 1)}`
        : 'AIRFLOW PATH',
      fansSub: fans ? `${fans.specs.airflowCfm} CFM · PWM` : 'INTAKE → EXHAUST',
    };
  }, [build]);

  if (!visible) return null;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 960 540"
      aria-hidden="true"
      className="blueprint-svg pointer-events-none h-full w-full select-none"
      style={{ ['--bp-p' as string]: 1 }}
    >
      <defs>
        <filter id="bp-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Stage 1: Cabinet outer chassis envelope & dimension ticks */}
      {stage.id === 'cabinet' && (
        <g filter="url(#bp-glow)">
          <path
            className="bp-draw"
            pathLength={1}
            d="M270 112 L685 112 L685 452 L270 452 Z"
            fill="none"
            stroke="rgba(68,138,255,0.65)"
            strokeWidth="1.25"
            strokeDasharray="1"
          />
          {/* Horizontal GPU span measurement */}
          <path
            className="bp-draw"
            pathLength={1}
            d="M320 326 L622 326 M320 318 L320 334 M622 318 L622 334"
            fill="none"
            stroke="rgba(245,247,255,0.75)"
            strokeWidth="1.1"
          />
          <text x="471" y="317" textAnchor="middle" className="bp-label">
            {labels.cabGpu}
          </text>
          {/* Top radiator clearance */}
          <path
            className="bp-draw"
            pathLength={1}
            d="M340 88 L600 88 M340 82 L340 94 M600 82 L600 94"
            fill="none"
            stroke="rgba(68,138,255,0.85)"
            strokeWidth="1.2"
          />
          <text x="470" y="79" textAnchor="middle" className="bp-label-accent">
            {labels.cabRad}
          </text>
          {/* Lower corner callout */}
          <path
            className="bp-draw"
            pathLength={1}
            d="M685 408 L735 408 L762 434"
            fill="none"
            stroke="rgba(245,247,255,0.6)"
            strokeWidth="1"
          />
          <text x="768" y="438" className="bp-label">
            {labels.cabFf}
          </text>
        </g>
      )}

      {/* Stage 2: Motherboard mounting grid */}
      {stage.id === 'motherboard' && (
        <g filter="url(#bp-glow)">
          <path
            className="bp-draw"
            pathLength={1}
            d="M358 140 L578 140 L578 398 L358 398 Z"
            fill="none"
            stroke="rgba(68,138,255,0.7)"
            strokeWidth="1.2"
          />
          {/* Standoff crosshairs */}
          {[
            [374, 156],
            [468, 156],
            [562, 156],
            [374, 270],
            [468, 270],
            [562, 270],
            [374, 382],
            [468, 382],
            [562, 382],
          ].map(([cx, cy]) => (
            <g key={`${cx}-${cy}`} className="bp-fade">
              <circle cx={cx} cy={cy} r="5" fill="none" stroke="rgba(245,247,255,0.55)" strokeWidth="1" />
              <circle cx={cx} cy={cy} r="1.5" fill="#448AFF" />
            </g>
          ))}
          <path
            className="bp-draw"
            pathLength={1}
            d="M578 190 L632 152 L718 152"
            fill="none"
            stroke="rgba(245,247,255,0.75)"
            strokeWidth="1.1"
          />
          <text x="634" y="144" className="bp-label-accent">
            {labels.moboTitle}
          </text>
          <text x="634" y="168" className="bp-label">
            {labels.moboChipset}
          </text>
        </g>
      )}

      {/* Stage 3: CPU precision socket reticle */}
      {stage.id === 'cpu' && (
        <g filter="url(#bp-glow)">
          <rect
            className="bp-draw"
            pathLength={1}
            x="426"
            y="168"
            width="108"
            height="108"
            rx="6"
            fill="none"
            stroke="rgba(68,138,255,0.9)"
            strokeWidth="1.4"
          />
          <circle
            className="bp-draw"
            pathLength={1}
            cx="480"
            cy="222"
            r="72"
            fill="none"
            stroke="rgba(245,247,255,0.35)"
            strokeWidth="1"
          />
          <path
            className="bp-draw"
            pathLength={1}
            d="M480 132 L480 156 M480 288 L480 312 M390 222 L414 222 M546 222 L570 222"
            fill="none"
            stroke="rgba(68,138,255,0.8)"
            strokeWidth="1.2"
          />
          <path
            className="bp-draw"
            pathLength={1}
            d="M534 186 L618 142 L742 142"
            fill="none"
            stroke="rgba(245,247,255,0.8)"
            strokeWidth="1.1"
          />
          <text x="622" y="134" className="bp-label-accent">
            {labels.cpuTitle}
          </text>
          <text x="622" y="158" className="bp-label">
            {labels.cpuSub}
          </text>
        </g>
      )}

      {/* Stage 4: NVMe SSD M.2 slot alignment */}
      {stage.id === 'storage' && (
        <g filter="url(#bp-glow)">
          <path
            className="bp-draw"
            pathLength={1}
            d="M298 258 L544 258 L544 300 L298 300 Z"
            fill="none"
            stroke="rgba(68,138,255,0.85)"
            strokeWidth="1.3"
          />
          <path
            className="bp-draw"
            pathLength={1}
            d="M298 320 L544 320 M298 313 L298 327 M544 313 L544 327"
            fill="none"
            stroke="rgba(245,247,255,0.75)"
            strokeWidth="1.1"
          />
          <text x="421" y="338" textAnchor="middle" className="bp-label">
            2280 · 80mm M.2 SLOT
          </text>
          <path
            className="bp-draw"
            pathLength={1}
            d="M544 268 L618 228 L754 228"
            fill="none"
            stroke="rgba(245,247,255,0.78)"
            strokeWidth="1.1"
          />
          <text x="622" y="220" className="bp-label-accent">
            {labels.ssdTitle}
          </text>
          <text x="622" y="244" className="bp-label">
            {labels.ssdSub}
          </text>
        </g>
      )}

      {/* Stage 5: RAM dual-channel DIMM guides */}
      {stage.id === 'ram' && (
        <g filter="url(#bp-glow)">
          {[562, 578, 594, 610].map((x, i) => (
            <line
              key={x}
              className="bp-draw"
              pathLength={1}
              x1={x}
              y1="146"
              x2={x}
              y2="314"
              stroke={i % 2 === 1 ? 'rgba(68,138,255,0.9)' : 'rgba(245,247,255,0.28)'}
              strokeWidth={i % 2 === 1 ? '1.6' : '1'}
            />
          ))}
          <path
            className="bp-draw"
            pathLength={1}
            d="M614 196 L678 164 L816 164"
            fill="none"
            stroke="rgba(245,247,255,0.8)"
            strokeWidth="1.1"
          />
          <text x="682" y="156" className="bp-label-accent">
            {labels.ramTitle}
          </text>
          <text x="682" y="180" className="bp-label">
            {labels.ramSub}
          </text>
        </g>
      )}

      {/* Stage 6: CPU Cooling radiator + tubing vector */}
      {stage.id === 'cooler' && (
        <g filter="url(#bp-glow)">
          <path
            className="bp-draw"
            pathLength={1}
            d="M324 102 L620 102 L620 144 L324 144 Z"
            fill="none"
            stroke="rgba(68,138,255,0.85)"
            strokeWidth="1.25"
          />
          {/* Upward heat exhaust arrows */}
          {[382, 472, 562].map((x) => (
            <path
              key={x}
              className="bp-draw"
              pathLength={1}
              d={`M${x} 96 L${x} 66 M${x - 6} 74 L${x} 66 L${x + 6} 74`}
              fill="none"
              stroke="rgba(139,92,246,0.85)"
              strokeWidth="1.3"
            />
          ))}
          <path
            className="bp-draw"
            pathLength={1}
            d="M620 124 L678 124 L700 104"
            fill="none"
            stroke="rgba(245,247,255,0.78)"
            strokeWidth="1.1"
          />
          <text x="706" y="102" className="bp-label-accent">
            {labels.coolerTitle}
          </text>
          <text x="706" y="118" className="bp-label">
            {labels.coolerSub}
          </text>
        </g>
      )}

      {/* Stage 7: PSU lower chamber & power routing */}
      {stage.id === 'psu' && (
        <g filter="url(#bp-glow)">
          <path
            className="bp-draw"
            pathLength={1}
            d="M286 382 L636 382 L636 456 L286 456 Z"
            fill="none"
            stroke="rgba(68,138,255,0.85)"
            strokeWidth="1.35"
          />
          {/* Routing path toward motherboard & GPU */}
          <path
            className="bp-draw"
            pathLength={1}
            d="M460 382 L460 318 L528 318"
            fill="none"
            stroke="rgba(139,92,246,0.78)"
            strokeWidth="1.2"
          />
          <path
            className="bp-draw"
            pathLength={1}
            d="M636 418 L690 386 L822 386"
            fill="none"
            stroke="rgba(245,247,255,0.8)"
            strokeWidth="1.1"
          />
          <text x="694" y="378" className="bp-label-accent">
            {labels.psuTitle}
          </text>
          <text x="694" y="402" className="bp-label">
            {labels.psuSub}
          </text>
        </g>
      )}

      {/* Stage 8: GPU length span & thickness callout */}
      {stage.id === 'gpu' && (
        <g filter="url(#bp-glow)">
          <path
            className="bp-draw"
            pathLength={1}
            d="M294 274 L616 274 L616 356 L294 356 Z"
            fill="none"
            stroke="rgba(68,138,255,0.8)"
            strokeWidth="1.25"
          />
          {/* Span line */}
          <path
            className="bp-draw"
            pathLength={1}
            d="M294 374 L616 374 M294 367 L294 381 M616 367 L616 381"
            fill="none"
            stroke="rgba(245,247,255,0.85)"
            strokeWidth="1.15"
          />
          <text x="455" y="394" textAnchor="middle" className="bp-label-accent">
            {labels.gpuTitle}
          </text>
          <path
            className="bp-draw"
            pathLength={1}
            d="M616 306 L678 278 L814 278"
            fill="none"
            stroke="rgba(245,247,255,0.75)"
            strokeWidth="1.1"
          />
          <text x="682" y="270" className="bp-label">
            {labels.gpuSub}
          </text>
        </g>
      )}

      {/* Stage 9: Case fans intake -> exhaust airflow streamlines */}
      {stage.id === 'fans' && (
        <g filter="url(#bp-glow)">
          {[206, 274, 342].map((y) => (
            <path
              key={y}
              className="bp-draw"
              pathLength={1}
              d={`M760 ${y} C640 ${y} 520 ${y - 26} 340 ${y - 26} L242 ${y - 26} M256 ${y - 34} L242 ${y - 26} L256 ${y - 18}`}
              fill="none"
              stroke="rgba(68,138,255,0.72)"
              strokeWidth="1.35"
            />
          ))}
          <text x="760" y="182" textAnchor="end" className="bp-label-accent">
            {labels.fansTitle}
          </text>
          <text x="760" y="198" textAnchor="end" className="bp-label">
            {labels.fansSub}
          </text>
        </g>
      )}
    </svg>
  );
}
