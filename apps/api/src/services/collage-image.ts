import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import encodeWebp, { init as initWebp } from '@jsquash/webp/encode.js';
import {
  PNG_SIZE,
  PREVIEW_SIZE,
  renderCollageSvg,
  type CollageInput,
} from '@gartway-quest/shared/collage';

/**
 * Erzeugt aus dem kanonischen SVG das maßgebliche PNG (2.048 × 2.048) und die
 * WebP-Vorschau (512 × 512). Beides ist nur abgeleitet und wird nicht
 * gespeichert. Ein kleiner Zwischenspeicher im Arbeitsspeicher reicht, weil
 * dieselbe Eingabe immer dieselben Bytes ergibt.
 */

const require = createRequire(import.meta.url);
let webpReady: Promise<void> | undefined;

interface WasmRuntime {
  WebAssembly: { compile(bytes: Uint8Array): Promise<unknown> };
}

function loadWebp(): Promise<void> {
  // Node.js kann seit Langem SIMD, deshalb genügt die schnelle Fassung des Kodierers.
  webpReady ??= (async () => {
    const bytes = readFileSync(require.resolve('@jsquash/webp/codec/enc/webp_enc_simd.wasm'));
    const compiled = await (globalThis as unknown as WasmRuntime).WebAssembly.compile(bytes);
    await (initWebp as (module: unknown) => Promise<unknown>)(compiled);
  })();
  return webpReady;
}

function rasterize(svg: string, size: number) {
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
    font: { loadSystemFonts: false },
    shapeRendering: 2,
    imageRendering: 0,
  }).render();
}

/** Rohe RGBA-Pixel, etwa für Prüfungen */
export function renderPixels(input: CollageInput, size: number): Uint8Array {
  return new Uint8Array(rasterize(renderCollageSvg(input), size).pixels);
}

export function renderPng(input: CollageInput): Buffer {
  return rasterize(renderCollageSvg(input), PNG_SIZE).asPng();
}

export async function renderWebp(input: CollageInput): Promise<Buffer> {
  await loadWebp();
  const image = rasterize(renderCollageSvg(input), PREVIEW_SIZE);
  const data = new Uint8ClampedArray(
    image.pixels.buffer,
    image.pixels.byteOffset,
    image.pixels.length,
  );
  const encoded = await encodeWebp(
    { data, width: image.width, height: image.height, colorSpace: 'srgb' },
    { quality: 82 },
  );
  return Buffer.from(encoded);
}

/** Fingerabdruck der Eingabe, zugleich ETag der Bilder */
export function inputFingerprint(input: CollageInput): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('base64url').slice(0, 32);
}

type Format = 'png' | 'webp';

export class CollageImages {
  private readonly cache = new Map<string, Promise<Buffer>>();

  constructor(private readonly capacity = 48) {}

  get(input: CollageInput, format: Format): Promise<Buffer> {
    const key = `${format}:${inputFingerprint(input)}`;
    const cached = this.cache.get(key);
    if (cached) {
      // Zuletzt genutzt nach hinten
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }
    const created =
      format === 'png' ? Promise.resolve().then(() => renderPng(input)) : renderWebp(input);
    created.catch(() => this.cache.delete(key));
    this.cache.set(key, created);
    while (this.cache.size > this.capacity) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
    return created;
  }
}
