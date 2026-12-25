export type CategoryId =
  | 'cabinet'
  | 'motherboard'
  | 'cpu'
  | 'storage'
  | 'ram'
  | 'cooler'
  | 'psu'
  | 'gpu'
  | 'fans';

export type StepId = CategoryId | 'summary';

export type FormFactor = 'ATX' | 'Micro-ATX' | 'Mini-ITX';
export type CpuSocket = 'AM5' | 'LGA1700' | 'AM4';
export type RamGeneration = 'DDR4' | 'DDR5';
export type StorageInterface = 'NVMe Gen5' | 'NVMe Gen4' | 'NVMe Gen3' | 'SATA';
export type CoolerType = 'Air' | 'AIO';
export type PsuFormFactor = 'ATX' | 'SFX';

export type CompatibilityStatus = 'compatible' | 'verify' | 'incompatible';

export interface BaseProduct {
  id: string;
  category: CategoryId;
  brand: string;
  model: string;
  priceInr: number; // Illustrative INR pricing for demo purposes
  image: string;
  shortSpec: string;
  highlight?: string;
  wattageEstimate?: number; // Estimated peak draw in Watts (0 or omitted for passive items)
  optional?: boolean;
  defaultQuantity?: number;
}

export interface CabinetProduct extends BaseProduct {
  category: 'cabinet';
  specs: {
    formFactors: FormFactor[];
    maxGpuLengthMm: number;
    maxGpuSlots: number;
    maxCoolerHeightMm: number;
    radiatorSupportMm: number[]; // e.g. [120, 240, 280, 360]
    psuSupport: PsuFormFactor[];
    color: 'Black' | 'White' | 'Gunmetal';
    fanMounts120: number;
    fanMounts140: number;
    totalFanSlots: number;
    includedFans: number;
    sidePanel: string;
  };
}

export interface MotherboardProduct extends BaseProduct {
  category: 'motherboard';
  specs: {
    socket: CpuSocket;
    chipset: string;
    formFactor: FormFactor;
    ramGeneration: RamGeneration;
    ramSlots: number;
    maxRamGb: number;
    maxRamSpeedMt: number;
    m2Slots: number;
    maxPcieGen: 3 | 4 | 5;
    sataPorts: number;
    wifi: boolean;
    biosReadyForSeries?: string[]; // e.g. ['Ryzen 7000', 'Ryzen 9000']
    biosUpdateMayBeRequiredFor?: string[]; // triggers 'verify'
  };
}

export interface CpuProduct extends BaseProduct {
  category: 'cpu';
  specs: {
    socket: CpuSocket;
    series: string;
    cores: number;
    threads: number;
    boostClockGhz: number;
    tdpWatts: number;
    peakPowerWatts: number;
    integratedGraphics: boolean;
    stockCoolerIncluded: boolean;
  };
}

export interface StorageProduct extends BaseProduct {
  category: 'storage';
  specs: {
    capacityGb: number;
    type: 'NVMe' | 'SATA';
    interface: StorageInterface;
    pcieGen?: 3 | 4 | 5;
    readSpeedMb: number;
    writeSpeedMb: number;
    formFactor: 'M.2 2280' | '2.5" SATA';
  };
}

export interface RamProduct extends BaseProduct {
  category: 'ram';
  specs: {
    generation: RamGeneration;
    capacityGb: number;
    modules: number; // e.g. 2 for 2x16GB
    speedMt: number;
    casLatency: string;
    rgb: boolean;
  };
}

export interface CoolerProduct extends BaseProduct {
  category: 'cooler';
  specs: {
    type: CoolerType;
    socketSupport: CpuSocket[];
    heightMm?: number; // For Air coolers
    radiatorSizeMm?: 120 | 240 | 280 | 360; // For AIO coolers
    maxTdpRatingWatts: number;
    rgb: boolean;
    noiseDb: number;
  };
}

export interface PsuProduct extends BaseProduct {
  category: 'psu';
  specs: {
    wattage: number;
    efficiencyRating: '80+ Bronze' | '80+ Gold' | '80+ Platinum';
    formFactor: PsuFormFactor;
    modular: 'Full' | 'Semi' | 'Non-Modular';
    atx30Native12Vhpwr: boolean;
    pcie8PinCount: number;
    eps8PinCount: number;
  };
}

export interface GpuProduct extends BaseProduct {
  category: 'gpu';
  specs: {
    chipsetVendor: 'NVIDIA' | 'AMD';
    vramGb: number;
    vramType: string;
    lengthMm: number;
    thicknessSlots: number;
    tdpWatts: number;
    recommendedPsuWatts: number;
    powerConnector: '1x 8-pin' | '2x 8-pin' | '3x 8-pin' | '12VHPWR';
    rgb: boolean;
  };
}

export interface FanProduct extends BaseProduct {
  category: 'fans';
  specs: {
    sizeMm: 120 | 140;
    packQuantity: number;
    rgb: boolean;
    maxRpm: number;
    airflowCfm: number;
    pwm: boolean;
  };
}

export type HardwareProduct =
  | CabinetProduct
  | MotherboardProduct
  | CpuProduct
  | StorageProduct
  | RamProduct
  | CoolerProduct
  | PsuProduct
  | GpuProduct
  | FanProduct;

export interface BuildItemSelection<T extends HardwareProduct = HardwareProduct> {
  product: T;
  quantity: number;
}

export type BuildState = Partial<{
  cabinet: BuildItemSelection<CabinetProduct>;
  motherboard: BuildItemSelection<MotherboardProduct>;
  cpu: BuildItemSelection<CpuProduct>;
  storage: BuildItemSelection<StorageProduct>;
  ram: BuildItemSelection<RamProduct>;
  cooler: BuildItemSelection<CoolerProduct>;
  psu: BuildItemSelection<PsuProduct>;
  gpu: BuildItemSelection<GpuProduct>;
  fans: BuildItemSelection<FanProduct>;
}>;

export interface CompatibilityFinding {
  id: string;
  severity: CompatibilityStatus;
  categories: CategoryId[];
  title: string;
  message: string;
  suggestedProductIds?: string[];
}

export interface ProductCompatibilityResult {
  status: CompatibilityStatus;
  reasons: string[];
}

export interface FullBuildCompatibility {
  overallStatus: CompatibilityStatus;
  findings: CompatibilityFinding[];
  categoryStatus: Record<CategoryId, CompatibilityStatus>;
  missingRequiredCategories: CategoryId[];
  estimatedWattage: number;
  recommendedPsuWatts: number;
}

export interface SavedBuild {
  id: string;
  name: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  totalInr: number;
  estimatedWattage: number;
  compatibilityStatus: CompatibilityStatus;
  selections: Record<string, { productId: string; quantity: number }>;
}

export interface LocalQuoteRecord {
  referenceId: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  city: string;
  assemblyOption: 'Full Assembly + Testing' | 'DIY Parts Kit';
  notes: string;
  buildName: string;
  totalInr: number;
  estimatedWattage: number;
  items: Array<{
    categoryLabel: string;
    name: string;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
  }>;
}

export interface AssemblyStageConfig {
  stageNumber: number;
  id: StepId;
  title: string;
  shortLabel: string;
  description: string;
  startFrame: number; // 1-indexed inclusive frame in public/frames/
  endFrame: number; // 1-indexed inclusive frame in public/frames/
  posterFrame: number; // Best single frame for static preview / reduced motion
  posterImage: string;
  sourceClipNote: string;
  isFocusHold?: boolean; // True when reusing a hold window for a step without a dedicated clip
  optional?: boolean;
  requiresQuantity?: boolean;
}

export interface FilterConfig {
  key: string;
  label: string;
  options: Array<{ value: string; label: string }>;
}
