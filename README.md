# RigForge — Custom Gaming PC Builder

RigForge combines a cinematic scroll-linked PC assembly animation (HTML5 Canvas + GSAP ScrollTrigger) with a live, step-by-step gaming PC hardware configurator, compatibility validation engine, INR pricing, and LocalStorage persistence.

## Local Setup

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

## Asset Placement

- **Sequential WebP Frames**: `public/frames/frame_0001.webp` through `public/frames/frame_0330.webp` (extracted from the 7 uploaded 1280×720 24 FPS MP4 clips at 10 FPS, 960×540 WebP, ~5.2 MB total).
- **Category Showcase Thumbnails**: `public/products/cat-*.webp` (high-resolution frames/crops generated directly from the uploaded MP4 clips).
- **Fallback MP4 Videos**: `public/assets/aistudio/*.mp4` (used automatically if WebP frames are missing).

## Re-extracting Frames with FFmpeg

To extract a single 15-second 24 FPS video into 360 WebP frames:

```bash
ffmpeg -y -i public/videos/assembly.mp4 -vf "fps=24,scale=960:540" -c:v libwebp -quality 72 public/frames/frame_%04d.webp
```

Then update `FRAME_SEQUENCE_CONFIG.totalFrames` and the `startFrame` / `endFrame` / `posterFrame` boundaries in `src/data/assemblyStages.ts`. Stages do **not** need equal durations.

## Replacing Demo Products with Real Inventory

All hardware products and category filter schemas live in **`src/data/products.ts`**, typed by **`src/types/hardware.ts`**.

To connect a real database or API:
1. Replace `PRODUCTS_BY_CATEGORY` in `src/data/products.ts` with data fetched from your backend API while matching the `HardwareProduct` union type (`CabinetProduct`, `MotherboardProduct`, `CpuProduct`, `StorageProduct`, `RamProduct`, `CoolerProduct`, `PsuProduct`, `GpuProduct`, `FanProduct`).
2. Keep physical specification fields populated (`socket`, `ramGeneration`, `formFactor`, `maxGpuLengthMm`, `radiatorSupportMm`, `wattage`, `powerConnector`, etc.) so `src/utils/compatibility.ts` can validate every selection accurately.
3. Update `src/components/QuoteModal.tsx` to POST quote payloads to your backend email/order endpoint (currently saved locally in `localStorage` as a demo summary).
