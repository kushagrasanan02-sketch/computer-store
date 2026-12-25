import { HARDWARE_CATEGORIES, REQUIRED_CATEGORIES } from '../data/assemblyStages';
import { PRODUCTS_BY_CATEGORY } from '../data/products';
import type {
  BuildState,
  CategoryId,
  CompatibilityFinding,
  CompatibilityStatus,
  FullBuildCompatibility,
  HardwareProduct,
  ProductCompatibilityResult,
} from '../types/hardware';
import { estimateSystemWattage, getRecommendedPsuWatts } from './pricing';

const STATUS_RANK: Record<CompatibilityStatus, number> = {
  compatible: 0,
  verify: 1,
  incompatible: 2,
};

function escalateStatus(
  current: CompatibilityStatus,
  next: CompatibilityStatus,
): CompatibilityStatus {
  return STATUS_RANK[next] > STATUS_RANK[current] ? next : current;
}

/**
 * Helper to find compatible alternative product IDs for a given category.
 */
export function findCompatibleSuggestions(
  category: CategoryId,
  build: BuildState,
  limit = 2,
): string[] {
  const candidates = PRODUCTS_BY_CATEGORY[category] ?? [];
  const currentId = build[category]?.product.id;
  return candidates
    .filter((candidate) => candidate.id !== currentId)
    .filter((candidate) => evaluateProductCompatibility(candidate, build).status === 'compatible')
    .slice(0, limit)
    .map((p) => p.id);
}

/**
 * Evaluates whether a single candidate product (or currently selected product)
 * is compatible with the rest of the selected build.
 */
export function evaluateProductCompatibility(
  candidate: HardwareProduct,
  build: BuildState,
  candidateQuantity = 1,
): ProductCompatibilityResult {
  let status: CompatibilityStatus = 'compatible';
  const reasons: string[] = [];

  const testBuild: BuildState = {
    ...build,
    [candidate.category]: { product: candidate, quantity: candidateQuantity },
  };

  const cabinet = testBuild.cabinet?.product;
  const motherboard = testBuild.motherboard?.product;
  const cpu = testBuild.cpu?.product;
  const storage = testBuild.storage;
  const ram = testBuild.ram;
  const cooler = testBuild.cooler?.product;
  const psu = testBuild.psu?.product;
  const gpu = testBuild.gpu?.product;
  const fans = testBuild.fans;

  const pushFinding = (sev: CompatibilityStatus, msg: string) => {
    status = escalateStatus(status, sev);
    reasons.push(msg);
  };

  // Cabinet <-> Motherboard
  if (
    cabinet &&
    motherboard &&
    (candidate.category === 'cabinet' || candidate.category === 'motherboard')
  ) {
    if (!cabinet.specs.formFactors.includes(motherboard.specs.formFactor)) {
      pushFinding(
        'incompatible',
        `${motherboard.specs.formFactor} board does not fit ${cabinet.model} (supports ${cabinet.specs.formFactors.join(', ')}).`,
      );
    }
  }

  // CPU <-> Motherboard socket & BIOS
  if (cpu && motherboard && (candidate.category === 'cpu' || candidate.category === 'motherboard')) {
    if (cpu.specs.socket !== motherboard.specs.socket) {
      pushFinding(
        'incompatible',
        `Socket mismatch: ${cpu.model} (${cpu.specs.socket}) requires a ${cpu.specs.socket} motherboard, not ${motherboard.specs.socket}.`,
      );
    } else if (motherboard.specs.biosUpdateMayBeRequiredFor?.includes(cpu.specs.series)) {
      pushFinding(
        'verify',
        `BIOS update may be required on ${motherboard.specs.chipset} to boot ${cpu.specs.series} processors.`,
      );
    }
  }

  // RAM <-> Motherboard
  if (ram && motherboard && (candidate.category === 'ram' || candidate.category === 'motherboard')) {
    const totalModules = ram.product.specs.modules * ram.quantity;
    const totalCapacity = ram.product.specs.capacityGb * ram.quantity;
    if (ram.product.specs.generation !== motherboard.specs.ramGeneration) {
      pushFinding(
        'incompatible',
        `${ram.product.specs.generation} memory is incompatible with this ${motherboard.specs.ramGeneration} motherboard.`,
      );
    }
    if (totalModules > motherboard.specs.ramSlots) {
      pushFinding(
        'incompatible',
        `Selected RAM uses ${totalModules} DIMM slots, but ${motherboard.model} only has ${motherboard.specs.ramSlots}.`,
      );
    }
    if (totalCapacity > motherboard.specs.maxRamGb) {
      pushFinding(
        'incompatible',
        `${totalCapacity}GB exceeds the motherboard's ${motherboard.specs.maxRamGb}GB max capacity.`,
      );
    }
    if (
      ram.product.specs.generation === motherboard.specs.ramGeneration &&
      ram.product.specs.speedMt > motherboard.specs.maxRamSpeedMt
    ) {
      pushFinding(
        'verify',
        `Rated speed (${ram.product.specs.speedMt} MT/s) exceeds listed board QVL (${motherboard.specs.maxRamSpeedMt} MT/s).`,
      );
    }
  }

  // Storage <-> Motherboard
  if (
    storage &&
    motherboard &&
    (candidate.category === 'storage' || candidate.category === 'motherboard')
  ) {
    if (storage.product.specs.type === 'NVMe') {
      if (storage.quantity > motherboard.specs.m2Slots) {
        pushFinding(
          'incompatible',
          `${storage.quantity}× M.2 drives exceed the board's ${motherboard.specs.m2Slots} M.2 slots.`,
        );
      }
      if (
        storage.product.specs.pcieGen &&
        storage.product.specs.pcieGen > motherboard.specs.maxPcieGen
      ) {
        pushFinding(
          'verify',
          `Gen${storage.product.specs.pcieGen} NVMe SSD will run at Gen${motherboard.specs.maxPcieGen} speed on ${motherboard.model}.`,
        );
      }
    } else if (storage.quantity > motherboard.specs.sataPorts) {
      pushFinding(
        'incompatible',
        `${storage.quantity}× SATA drives exceed ${motherboard.specs.sataPorts} SATA ports.`,
      );
    }
  }

  // Cooler <-> CPU socket & thermal rating
  if (cooler && cpu && (candidate.category === 'cooler' || candidate.category === 'cpu')) {
    if (!cooler.specs.socketSupport.includes(cpu.specs.socket)) {
      pushFinding(
        'incompatible',
        `${cooler.model} does not list mounting support for ${cpu.specs.socket}.`,
      );
    }
    if (cooler.specs.maxTdpRatingWatts < cpu.specs.peakPowerWatts) {
      pushFinding(
        'verify',
        `${cpu.model} can draw ~${cpu.specs.peakPowerWatts}W peak; cooler is rated up to ${cooler.specs.maxTdpRatingWatts}W.`,
      );
    }
  }

  // Cooler <-> Cabinet clearance / radiator support
  if (cooler && cabinet && (candidate.category === 'cooler' || candidate.category === 'cabinet')) {
    if (
      cooler.specs.type === 'Air' &&
      cooler.specs.heightMm &&
      cooler.specs.heightMm > cabinet.specs.maxCoolerHeightMm
    ) {
      pushFinding(
        'incompatible',
        `Air cooler height (${cooler.specs.heightMm}mm) exceeds ${cabinet.model} clearance (${cabinet.specs.maxCoolerHeightMm}mm).`,
      );
    }
    if (
      cooler.specs.type === 'AIO' &&
      cooler.specs.radiatorSizeMm &&
      !cabinet.specs.radiatorSupportMm.includes(cooler.specs.radiatorSizeMm)
    ) {
      pushFinding(
        'incompatible',
        `${cooler.specs.radiatorSizeMm}mm radiator does not fit ${cabinet.model} (supports ${cabinet.specs.radiatorSupportMm.join(' / ')}mm).`,
      );
    }
  }

  // PSU <-> Cabinet form factor
  if (psu && cabinet && (candidate.category === 'psu' || candidate.category === 'cabinet')) {
    if (!cabinet.specs.psuSupport.includes(psu.specs.formFactor)) {
      pushFinding(
        'incompatible',
        `${psu.specs.formFactor} power supply is incompatible with ${cabinet.model} (supports ${cabinet.specs.psuSupport.join(', ')}).`,
      );
    }
  }

  // GPU <-> Cabinet dimensions
  if (gpu && cabinet && (candidate.category === 'gpu' || candidate.category === 'cabinet')) {
    if (gpu.specs.lengthMm > cabinet.specs.maxGpuLengthMm) {
      pushFinding(
        'incompatible',
        `GPU length (${gpu.specs.lengthMm}mm) exceeds ${cabinet.model} clearance (${cabinet.specs.maxGpuLengthMm}mm).`,
      );
    }
    if (gpu.specs.thicknessSlots > cabinet.specs.maxGpuSlots) {
      pushFinding(
        'incompatible',
        `GPU thickness (${gpu.specs.thicknessSlots} slots) exceeds ${cabinet.model} limit (${cabinet.specs.maxGpuSlots} slots).`,
      );
    }
    if (
      cooler?.specs.type === 'AIO' &&
      cabinet.specs.maxGpuLengthMm - gpu.specs.lengthMm < 28
    ) {
      pushFinding(
        'verify',
        `Tight clearance (${cabinet.specs.maxGpuLengthMm - gpu.specs.lengthMm}mm left) — confirm front vs. top radiator placement.`,
      );
    }
  }

  // PSU <-> GPU wattage & connector checks
  if (psu && (candidate.category === 'psu' || candidate.category === 'gpu' || candidate.category === 'cpu')) {
    const estWatts = estimateSystemWattage(testBuild);
    const recWatts = getRecommendedPsuWatts(estWatts);
    const gpuRec = gpu?.specs.recommendedPsuWatts ?? 0;
    const minRecommended = Math.max(recWatts, gpuRec);

    if (psu.specs.wattage < estWatts + 50) {
      pushFinding(
        'incompatible',
        `Insufficient wattage: ${psu.specs.wattage}W PSU is below safe load for ~${estWatts}W estimated draw.`,
      );
    } else if (psu.specs.wattage < minRecommended) {
      pushFinding(
        'verify',
        `Borderline headroom: ${psu.specs.wattage}W PSU meets bare draw (~${estWatts}W), but ${minRecommended}W+ is recommended.`,
      );
    }

    if (gpu && candidate.category !== 'cpu') {
      if (gpu.specs.powerConnector === '12VHPWR' && !psu.specs.atx30Native12Vhpwr) {
        if (psu.specs.pcie8PinCount < 2) {
          pushFinding(
            'incompatible',
            `${psu.model} lacks required PCIe connectors for ${gpu.model} (12VHPWR adapter needs 2–3× 8-pin).`,
          );
        } else {
          pushFinding(
            'verify',
            `${psu.model} lacks native ATX 3.0 12VHPWR — requires included 8-pin adapter cable.`,
          );
        }
      }
      if (gpu.specs.powerConnector === '3x 8-pin' && psu.specs.pcie8PinCount < 3) {
        pushFinding(
          'incompatible',
          `${gpu.model} requires 3× 8-pin PCIe power connectors; PSU provides ${psu.specs.pcie8PinCount}.`,
        );
      }
      if (gpu.specs.powerConnector === '2x 8-pin' && psu.specs.pcie8PinCount < 2) {
        pushFinding(
          'incompatible',
          `${gpu.model} requires 2× 8-pin PCIe power connectors; PSU provides ${psu.specs.pcie8PinCount}.`,
        );
      }
    }
  }

  // Case Fans <-> Cabinet mounts
  if (fans && cabinet && (candidate.category === 'fans' || candidate.category === 'cabinet')) {
    const totalFanCount = fans.product.specs.packQuantity * fans.quantity;
    const availableForSize =
      fans.product.specs.sizeMm === 140
        ? cabinet.specs.fanMounts140
        : cabinet.specs.fanMounts120;
    if (totalFanCount > availableForSize) {
      pushFinding(
        'incompatible',
        `${totalFanCount}× ${fans.product.specs.sizeMm}mm fans exceed ${cabinet.model}'s ${availableForSize} mounts for that size.`,
      );
    } else if (totalFanCount + cabinet.specs.includedFans > cabinet.specs.totalFanSlots) {
      pushFinding(
        'verify',
        `${totalFanCount} added + ${cabinet.specs.includedFans} included fans exceed ${cabinet.specs.totalFanSlots} slots — remove stock fans during assembly.`,
      );
    }
  }

  return { status, reasons };
}

/**
 * Full build audit across all selected components.
 * Never marks a build fully compatible when required categories are missing.
 */
export function evaluateFullBuild(build: BuildState): FullBuildCompatibility {
  const findings: CompatibilityFinding[] = [];
  const categoryStatus: Record<CategoryId, CompatibilityStatus> = {
    cabinet: 'compatible',
    motherboard: 'compatible',
    cpu: 'compatible',
    storage: 'compatible',
    ram: 'compatible',
    cooler: 'compatible',
    psu: 'compatible',
    gpu: 'compatible',
    fans: 'compatible',
  };

  const estimatedWattage = estimateSystemWattage(build);
  const recommendedPsuWatts = Math.max(
    getRecommendedPsuWatts(estimatedWattage),
    build.gpu?.product.specs.recommendedPsuWatts ?? 0,
  );

  const missingRequiredCategories = REQUIRED_CATEGORIES.filter((cat) => !build[cat]);

  const addFinding = (finding: CompatibilityFinding) => {
    findings.push(finding);
    for (const cat of finding.categories) {
      categoryStatus[cat] = escalateStatus(categoryStatus[cat], finding.severity);
    }
  };

  const { cabinet, motherboard, cpu, storage, ram, cooler, psu, gpu, fans } = build;

  // 1. Cabinet vs Motherboard
  if (cabinet && motherboard) {
    if (!cabinet.product.specs.formFactors.includes(motherboard.product.specs.formFactor)) {
      addFinding({
        id: 'cab-mobo-formfactor',
        severity: 'incompatible',
        categories: ['cabinet', 'motherboard'],
        title: 'Motherboard Form Factor Mismatch',
        message: `${motherboard.product.model} (${motherboard.product.specs.formFactor}) cannot mount inside ${cabinet.product.model} (supports ${cabinet.product.specs.formFactors.join(', ')}).`,
        suggestedProductIds: findCompatibleSuggestions('motherboard', build),
      });
    }
  }

  // 2. CPU vs Motherboard
  if (cpu && motherboard) {
    if (cpu.product.specs.socket !== motherboard.product.specs.socket) {
      addFinding({
        id: 'cpu-mobo-socket',
        severity: 'incompatible',
        categories: ['cpu', 'motherboard'],
        title: 'CPU Socket Mismatch',
        message: `${cpu.product.model} uses socket ${cpu.product.specs.socket}, which is incompatible with ${motherboard.product.model} (${motherboard.product.specs.socket}).`,
        suggestedProductIds: findCompatibleSuggestions('cpu', build),
      });
    } else if (
      motherboard.product.specs.biosUpdateMayBeRequiredFor?.includes(cpu.product.specs.series)
    ) {
      addFinding({
        id: 'cpu-mobo-bios',
        severity: 'verify',
        categories: ['cpu', 'motherboard'],
        title: 'BIOS Update Check Recommended',
        message: `${motherboard.product.model} (${motherboard.product.specs.chipset}) may require a BIOS update to boot ${cpu.product.specs.series} CPUs. Confirm BIOS revision before assembly.`,
        suggestedProductIds: findCompatibleSuggestions('motherboard', build),
      });
    }
  }

  // 3. RAM vs Motherboard
  if (ram && motherboard) {
    const totalModules = ram.product.specs.modules * ram.quantity;
    const totalCap = ram.product.specs.capacityGb * ram.quantity;
    if (ram.product.specs.generation !== motherboard.product.specs.ramGeneration) {
      addFinding({
        id: 'ram-mobo-gen',
        severity: 'incompatible',
        categories: ['ram', 'motherboard'],
        title: 'Memory Generation Mismatch',
        message: `${ram.product.model} is ${ram.product.specs.generation}, but ${motherboard.product.model} only accepts ${motherboard.product.specs.ramGeneration} memory.`,
        suggestedProductIds: findCompatibleSuggestions('ram', build),
      });
    }
    if (totalModules > motherboard.product.specs.ramSlots) {
      addFinding({
        id: 'ram-mobo-slots',
        severity: 'incompatible',
        categories: ['ram', 'motherboard'],
        title: 'Insufficient DIMM Slots',
        message: `Selected quantity uses ${totalModules} memory sticks, while ${motherboard.product.model} offers ${motherboard.product.specs.ramSlots} slots.`,
      });
    }
    if (totalCap > motherboard.product.specs.maxRamGb) {
      addFinding({
        id: 'ram-mobo-cap',
        severity: 'incompatible',
        categories: ['ram', 'motherboard'],
        title: 'Memory Capacity Limit Exceeded',
        message: `${totalCap}GB exceeds ${motherboard.product.model}'s maximum supported capacity of ${motherboard.product.specs.maxRamGb}GB.`,
      });
    }
    if (
      ram.product.specs.generation === motherboard.product.specs.ramGeneration &&
      ram.product.specs.speedMt > motherboard.product.specs.maxRamSpeedMt
    ) {
      addFinding({
        id: 'ram-mobo-speed',
        severity: 'verify',
        categories: ['ram', 'motherboard'],
        title: 'RAM Speed Above Board QVL',
        message: `${ram.product.specs.speedMt} MT/s exceeds motherboard's rated ${motherboard.product.specs.maxRamSpeedMt} MT/s. EXPO/XMP stability should be verified.`,
      });
    }
  }

  // 4. Storage vs Motherboard
  if (storage && motherboard) {
    if (storage.product.specs.type === 'NVMe') {
      if (storage.quantity > motherboard.product.specs.m2Slots) {
        addFinding({
          id: 'ssd-m2-slots',
          severity: 'incompatible',
          categories: ['storage', 'motherboard'],
          title: 'Insufficient M.2 Slots',
          message: `${storage.quantity}× M.2 drives exceed the ${motherboard.product.specs.m2Slots} M.2 slots on ${motherboard.product.model}.`,
        });
      }
      if (
        storage.product.specs.pcieGen &&
        storage.product.specs.pcieGen > motherboard.product.specs.maxPcieGen
      ) {
        addFinding({
          id: 'ssd-pcie-gen',
          severity: 'verify',
          categories: ['storage', 'motherboard'],
          title: 'Storage Bandwidth Capped',
          message: `${storage.product.model} is PCIe Gen${storage.product.specs.pcieGen}, while ${motherboard.product.model} tops out at Gen${motherboard.product.specs.maxPcieGen}. It will work at reduced peak speed.`,
        });
      }
    } else if (storage.quantity > motherboard.product.specs.sataPorts) {
      addFinding({
        id: 'ssd-sata-ports',
        severity: 'incompatible',
        categories: ['storage', 'motherboard'],
        title: 'Insufficient SATA Ports',
        message: `${storage.quantity}× SATA drives exceed ${motherboard.product.specs.sataPorts} available SATA ports.`,
      });
    }
  }

  // 5. Cooler vs CPU & Cabinet
  if (cooler && cpu) {
    if (!cooler.product.specs.socketSupport.includes(cpu.product.specs.socket)) {
      addFinding({
        id: 'cooler-cpu-socket',
        severity: 'incompatible',
        categories: ['cooler', 'cpu'],
        title: 'Cooler Bracket Missing',
        message: `${cooler.product.model} does not include mounting support for ${cpu.product.specs.socket}.`,
        suggestedProductIds: findCompatibleSuggestions('cooler', build),
      });
    }
    if (cooler.product.specs.maxTdpRatingWatts < cpu.product.specs.peakPowerWatts) {
      addFinding({
        id: 'cooler-tdp',
        severity: 'verify',
        categories: ['cooler', 'cpu'],
        title: 'Thermal Headroom Tight',
        message: `${cpu.product.model} can draw up to ${cpu.product.specs.peakPowerWatts}W under load, above ${cooler.product.model}'s ${cooler.product.specs.maxTdpRatingWatts}W rating.`,
        suggestedProductIds: findCompatibleSuggestions('cooler', build),
      });
    }
  }

  if (cooler && cabinet) {
    if (
      cooler.product.specs.type === 'Air' &&
      cooler.product.specs.heightMm &&
      cooler.product.specs.heightMm > cabinet.product.specs.maxCoolerHeightMm
    ) {
      addFinding({
        id: 'cooler-cab-height',
        severity: 'incompatible',
        categories: ['cooler', 'cabinet'],
        title: 'Air Cooler Too Tall',
        message: `${cooler.product.model} (${cooler.product.specs.heightMm}mm) exceeds ${cabinet.product.model}'s max cooler height (${cabinet.product.specs.maxCoolerHeightMm}mm).`,
        suggestedProductIds: findCompatibleSuggestions('cooler', build),
      });
    }
    if (
      cooler.product.specs.type === 'AIO' &&
      cooler.product.specs.radiatorSizeMm &&
      !cabinet.product.specs.radiatorSupportMm.includes(cooler.product.specs.radiatorSizeMm)
    ) {
      addFinding({
        id: 'cooler-cab-rad',
        severity: 'incompatible',
        categories: ['cooler', 'cabinet'],
        title: 'Radiator Size Not Supported',
        message: `${cooler.product.specs.radiatorSizeMm}mm AIO radiator cannot mount in ${cabinet.product.model} (supports ${cabinet.product.specs.radiatorSupportMm.join(' / ')}mm).`,
        suggestedProductIds: findCompatibleSuggestions('cooler', build),
      });
    }
  }

  // 6. GPU vs Cabinet
  if (gpu && cabinet) {
    if (gpu.product.specs.lengthMm > cabinet.product.specs.maxGpuLengthMm) {
      addFinding({
        id: 'gpu-cab-length',
        severity: 'incompatible',
        categories: ['gpu', 'cabinet'],
        title: 'GPU Exceeds Case Length',
        message: `${gpu.product.model} is ${gpu.product.specs.lengthMm}mm long, exceeding ${cabinet.product.model}'s ${cabinet.product.specs.maxGpuLengthMm}mm clearance.`,
        suggestedProductIds: findCompatibleSuggestions('gpu', build),
      });
    }
    if (gpu.product.specs.thicknessSlots > cabinet.product.specs.maxGpuSlots) {
      addFinding({
        id: 'gpu-cab-slots',
        severity: 'incompatible',
        categories: ['gpu', 'cabinet'],
        title: 'GPU Thickness Conflict',
        message: `${gpu.product.model} occupies ${gpu.product.specs.thicknessSlots} slots, exceeding the chassis limit of ${cabinet.product.specs.maxGpuSlots} slots.`,
        suggestedProductIds: findCompatibleSuggestions('gpu', build),
      });
    }
  }

  // 7. PSU vs Cabinet, Wattage & Connectors
  if (psu && cabinet) {
    if (!cabinet.product.specs.psuSupport.includes(psu.product.specs.formFactor)) {
      addFinding({
        id: 'psu-cab-ff',
        severity: 'incompatible',
        categories: ['psu', 'cabinet'],
        title: 'PSU Form Factor Mismatch',
        message: `${psu.product.model} (${psu.product.specs.formFactor}) does not fit ${cabinet.product.model} (requires ${cabinet.product.specs.psuSupport.join(' / ')}).`,
        suggestedProductIds: findCompatibleSuggestions('psu', build),
      });
    }
  }

  if (psu) {
    if (psu.product.specs.wattage < estimatedWattage + 50) {
      addFinding({
        id: 'psu-wattage-low',
        severity: 'incompatible',
        categories: ['psu', ...(gpu ? (['gpu'] as CategoryId[]) : [])],
        title: 'Insufficient Power Supply',
        message: `Selected ${psu.product.specs.wattage}W PSU cannot safely power ~${estimatedWattage}W peak load. Upgrade to ${recommendedPsuWatts}W or higher.`,
        suggestedProductIds: findCompatibleSuggestions('psu', build),
      });
    } else if (psu.product.specs.wattage < recommendedPsuWatts) {
      addFinding({
        id: 'psu-wattage-margin',
        severity: 'verify',
        categories: ['psu', ...(gpu ? (['gpu'] as CategoryId[]) : [])],
        title: 'Limited PSU Headroom',
        message: `${psu.product.specs.wattage}W meets peak load (~${estimatedWattage}W), but ${recommendedPsuWatts}W+ is recommended for quiet operation and transient spikes.`,
        suggestedProductIds: findCompatibleSuggestions('psu', build),
      });
    }

    if (gpu) {
      if (gpu.product.specs.powerConnector === '12VHPWR' && !psu.product.specs.atx30Native12Vhpwr) {
        addFinding({
          id: 'psu-12vhpwr-adapter',
          severity: psu.product.specs.pcie8PinCount < 2 ? 'incompatible' : 'verify',
          categories: ['psu', 'gpu'],
          title:
            psu.product.specs.pcie8PinCount < 2
              ? 'Missing PCIe Power Cables'
              : 'Requires 12VHPWR Adapter',
          message:
            psu.product.specs.pcie8PinCount < 2
              ? `${psu.product.model} does not have enough 8-pin cables to feed the GPU adapter.`
              : `${gpu.product.model} uses 12VHPWR. Your PSU is not native ATX 3.0, so use the included 8-pin adapter or choose an ATX 3.0 PSU.`,
          suggestedProductIds: findCompatibleSuggestions('psu', build),
        });
      }
      if (gpu.product.specs.powerConnector === '3x 8-pin' && psu.product.specs.pcie8PinCount < 3) {
        addFinding({
          id: 'psu-3x8pin',
          severity: 'incompatible',
          categories: ['psu', 'gpu'],
          title: 'Insufficient 8-Pin PCIe Connectors',
          message: `${gpu.product.model} requires 3× 8-pin cables, but ${psu.product.model} only includes ${psu.product.specs.pcie8PinCount}.`,
          suggestedProductIds: findCompatibleSuggestions('psu', build),
        });
      }
    }
  }

  // 8. Case Fans vs Cabinet
  if (fans && cabinet) {
    const qty = fans.product.specs.packQuantity * fans.quantity;
    const maxForSize =
      fans.product.specs.sizeMm === 140
        ? cabinet.product.specs.fanMounts140
        : cabinet.product.specs.fanMounts120;
    if (qty > maxForSize) {
      addFinding({
        id: 'fans-size-limit',
        severity: 'incompatible',
        categories: ['fans', 'cabinet'],
        title: 'Fan Mount Limit Exceeded',
        message: `${qty}× ${fans.product.specs.sizeMm}mm fans exceed ${cabinet.product.model}'s ${maxForSize} mounts for that size.`,
        suggestedProductIds: findCompatibleSuggestions('fans', build),
      });
    } else if (qty + cabinet.product.specs.includedFans > cabinet.product.specs.totalFanSlots) {
      addFinding({
        id: 'fans-stock-overlap',
        severity: 'verify',
        categories: ['fans', 'cabinet'],
        title: 'Stock Fan Replacement Needed',
        message: `Total fan count (${qty + cabinet.product.specs.includedFans}) exceeds ${cabinet.product.specs.totalFanSlots} slots; remove pre-installed fans when installing this pack.`,
      });
    }
  }

  // 9. No GPU + no iGPU warning
  if (!gpu && cpu && !cpu.product.specs.integratedGraphics) {
    addFinding({
      id: 'missing-display-output',
      severity: 'verify',
      categories: ['cpu', 'gpu'],
      title: 'Discrete GPU Required',
      message: `${cpu.product.model} has no integrated graphics. Add a graphics card to receive video output.`,
    });
  }

  // 10. Missing required specs -> never claim fully compatible
  let overallStatus: CompatibilityStatus = 'compatible';
  for (const f of findings) {
    overallStatus = escalateStatus(overallStatus, f.severity);
  }
  if (missingRequiredCategories.length > 0 && overallStatus === 'compatible') {
    overallStatus = 'verify';
  }

  // Ensure every selected category has valid baseline status
  for (const cat of HARDWARE_CATEGORIES) {
    if (!build[cat]) {
      categoryStatus[cat] = 'compatible';
    }
  }

  return {
    overallStatus,
    findings,
    categoryStatus,
    missingRequiredCategories,
    estimatedWattage,
    recommendedPsuWatts,
  };
}

export function statusLabel(status: CompatibilityStatus): string {
  switch (status) {
    case 'compatible':
      return 'Compatible';
    case 'verify':
      return 'Needs verification';
    case 'incompatible':
      return 'Incompatible';
  }
}
