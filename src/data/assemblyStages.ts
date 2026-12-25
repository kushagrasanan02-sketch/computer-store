import type { AssemblyStageConfig, CategoryId } from '../types/hardware';

/**
 * Editable assembly frame sequence configuration.
 *
 * Extracted from the 7 uploaded 1280x720 24fps MP4 clips into 330 sequential WebP frames
 * at 10 FPS (960x540, ~5.2 MB total) stored in public/frames/frame_0001.webp .. frame_0330.webp.
 *
 * You can freely tune startFrame, endFrame, and posterFrame after replacing or re-extracting
 * the WebP image sequence. Stages do NOT need equal frame durations.
 */
export const FRAME_SEQUENCE_CONFIG = {
  totalFrames: 330,
  framePathPrefix: '/frames/frame_',
  frameExtension: '.webp',
  padLength: 4,
  width: 960,
  height: 540,
  fps: 10,
  priorityFrameCount: 24,
  batchSize: 18,
  /**
   * Optional MP4 fallback clips if WebP frames are missing or removed in a future deployment.
   */
  fallbackVideoClips: [
    {
      stageIds: ['cabinet'] as const,
      src: '/assets/aistudio/PC_case_glass_panel_detaching_5e2e7124_5894f006.mp4',
    },
    {
      stageIds: ['motherboard', 'cpu'] as const,
      src: '/assets/aistudio/Motherboard_installing_in_PC_case_0d6de5dd_bbc60b1f.mp4',
    },
    {
      stageIds: ['storage'] as const,
      src: '/assets/aistudio/Installing_M.2_SSD_onto_motherboard_562e5451_d6fa8572.mp4',
    },
    {
      stageIds: ['ram'] as const,
      src: '/assets/aistudio/RAM_modules_inserting_into_mothe__e5ae23e7_10f99fb9.mp4',
    },
    {
      stageIds: ['cooler', 'psu'] as const,
      src: '/assets/aistudio/Installing_liquid_CPU_cooler_in_ba33a1a8_7f3c6477.mp4',
    },
    {
      stageIds: ['gpu'] as const,
      src: '/assets/aistudio/Graphics_card_installing_in_PC_26de2aa1_607ecd22.mp4',
    },
    {
      stageIds: ['fans', 'summary'] as const,
      src: '/assets/aistudio/Installing_fans_in_PC_case_98c464bf_8f2ed7a6.mp4',
    },
  ],
};

export function getFrameUrl(frameNumber: number): string {
  const clamped = Math.max(1, Math.min(FRAME_SEQUENCE_CONFIG.totalFrames, Math.round(frameNumber)));
  const padded = String(clamped).padStart(FRAME_SEQUENCE_CONFIG.padLength, '0');
  return `${FRAME_SEQUENCE_CONFIG.framePathPrefix}${padded}${FRAME_SEQUENCE_CONFIG.frameExtension}`;
}

export const ASSEMBLY_STAGES: AssemblyStageConfig[] = [
  {
    stageNumber: 1,
    id: 'cabinet',
    title: 'PC Cabinet',
    shortLabel: 'Cabinet',
    description:
      'Set the foundation for airflow, motherboard compatibility, GPU clearance, and radiator mounting.',
    startFrame: 1,
    endFrame: 40,
    posterFrame: 22,
    posterImage: '/products/cat-cabinet.webp',
    sourceClipNote: 'Tempered glass panel opening sequence',
  },
  {
    stageNumber: 2,
    id: 'motherboard',
    title: 'Motherboard',
    shortLabel: 'Motherboard',
    description:
      'Choose the chipset, CPU socket, memory generation, and expansion slots that anchor your rig.',
    startFrame: 41,
    endFrame: 78,
    posterFrame: 64,
    posterImage: '/products/cat-motherboard.webp',
    sourceClipNote: 'ATX motherboard chassis installation',
  },
  {
    stageNumber: 3,
    id: 'cpu',
    title: 'Processor',
    shortLabel: 'CPU',
    description:
      'Select your processor cores, boost clocks, and thermal profile matched to your motherboard socket.',
    startFrame: 79,
    endFrame: 90,
    posterFrame: 88,
    posterImage: '/products/cat-cpu.webp',
    sourceClipNote: 'Motherboard socket detail view',
    isFocusHold: true,
  },
  {
    stageNumber: 4,
    id: 'storage',
    title: 'SSD / Storage',
    shortLabel: 'Storage',
    description:
      'Configure fast NVMe M.2 or SATA storage for rapid boot times, creative workloads, and game libraries.',
    startFrame: 91,
    endFrame: 130,
    posterFrame: 112,
    posterImage: '/products/cat-storage.webp',
    sourceClipNote: 'M.2 NVMe drive installation sequence',
    requiresQuantity: true,
  },
  {
    stageNumber: 5,
    id: 'ram',
    title: 'Memory (RAM)',
    shortLabel: 'RAM',
    description:
      'Match DDR4 or DDR5 memory kits to your motherboard for smooth multitasking and stable frame pacing.',
    startFrame: 131,
    endFrame: 170,
    posterFrame: 156,
    posterImage: '/products/cat-ram.webp',
    sourceClipNote: 'Dual-channel RAM insertion sequence',
    requiresQuantity: true,
  },
  {
    stageNumber: 6,
    id: 'cooler',
    title: 'CPU Cooling',
    shortLabel: 'Cooling',
    description:
      'Keep sustained boost clocks cool and quiet with a tower air cooler or top-mounted liquid AIO radiator.',
    startFrame: 171,
    endFrame: 215,
    posterFrame: 202,
    posterImage: '/products/cat-cooler.webp',
    sourceClipNote: 'Liquid AIO radiator & pump mounting sequence',
  },
  {
    stageNumber: 7,
    id: 'psu',
    title: 'Power Supply',
    shortLabel: 'PSU',
    description:
      'Size reliable wattage, efficiency rating, and PCIe or native 12VHPWR power delivery for your full load.',
    startFrame: 216,
    endFrame: 230,
    posterFrame: 226,
    posterImage: '/products/cat-psu.webp',
    sourceClipNote: 'Shrouded lower PSU chamber & routing preview',
    isFocusHold: true,
  },
  {
    stageNumber: 8,
    id: 'gpu',
    title: 'Graphics Card',
    shortLabel: 'GPU',
    description:
      'Pick your rendering powerhouse while verifying card length, slot thickness, and chassis clearance.',
    startFrame: 231,
    endFrame: 290,
    posterFrame: 268,
    posterImage: '/products/cat-gpu.webp',
    sourceClipNote: 'Triple-fan GPU seating & power connection sequence',
    optional: true,
  },
  {
    stageNumber: 9,
    id: 'fans',
    title: 'Case Fans & Finishing',
    shortLabel: 'Case Fans',
    description:
      'Complete positive-pressure intake and exhaust airflow with matched 120mm or 140mm PWM fan packs.',
    startFrame: 291,
    endFrame: 315,
    posterFrame: 306,
    posterImage: '/products/cat-fans.webp',
    sourceClipNote: 'Front intake & rear exhaust fan installation',
    optional: true,
    requiresQuantity: true,
  },
  {
    stageNumber: 10,
    id: 'summary',
    title: 'Final RGB Reveal',
    shortLabel: 'Summary',
    description:
      'Inspect your complete build list, compatibility checks, estimated wattage, and final illuminated showcase.',
    startFrame: 316,
    endFrame: 330,
    posterFrame: 329,
    posterImage: '/products/cat-final.webp',
    sourceClipNote: 'Powered-on illuminated RGB showcase',
  },
];

export const HARDWARE_CATEGORIES: CategoryId[] = [
  'cabinet',
  'motherboard',
  'cpu',
  'storage',
  'ram',
  'cooler',
  'psu',
  'gpu',
  'fans',
];

export const REQUIRED_CATEGORIES: CategoryId[] = [
  'cabinet',
  'motherboard',
  'cpu',
  'storage',
  'ram',
  'cooler',
  'psu',
];

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  cabinet: 'PC Cabinet',
  motherboard: 'Motherboard',
  cpu: 'Processor',
  storage: 'SSD / Storage',
  ram: 'RAM',
  cooler: 'CPU Cooler',
  psu: 'Power Supply',
  gpu: 'Graphics Card',
  fans: 'Case Fans',
};

export function getStageForFrame(frameNumber: number): AssemblyStageConfig {
  const clamped = Math.max(1, Math.min(FRAME_SEQUENCE_CONFIG.totalFrames, frameNumber));
  for (const stage of ASSEMBLY_STAGES) {
    if (clamped >= stage.startFrame && clamped <= stage.endFrame) {
      return stage;
    }
  }
  return ASSEMBLY_STAGES[ASSEMBLY_STAGES.length - 1];
}

export function getStageById(id: string): AssemblyStageConfig {
  return ASSEMBLY_STAGES.find((stage) => stage.id === id) ?? ASSEMBLY_STAGES[0];
}

export function getProgressForStage(stageIndex: number): number {
  const stage = ASSEMBLY_STAGES[Math.max(0, Math.min(ASSEMBLY_STAGES.length - 1, stageIndex))];
  // Aim near the crisp completion frame of that stage
  const targetFrame = Math.round(stage.startFrame + (stage.endFrame - stage.startFrame) * 0.72);
  return (targetFrame - 1) / (FRAME_SEQUENCE_CONFIG.totalFrames - 1);
}
