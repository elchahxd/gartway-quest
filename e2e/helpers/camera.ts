import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import QRCode from 'qrcode';
import type { Page } from '@playwright/test';

/** Schreibt ein Video im Format Y4M mit dem QR-Code, als Eingabe der nachgebildeten Kamera. */
export function qrVideo(text: string): string {
  const width = 640;
  const height = 480;
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const scale = Math.floor(360 / (modules.size + 8));
  const offsetX = Math.floor((width - modules.size * scale) / 2);
  const offsetY = Math.floor((height - modules.size * scale) / 2);
  const luma = Buffer.alloc(width * height, 235);
  for (let row = 0; row < modules.size; row += 1) {
    for (let col = 0; col < modules.size; col += 1) {
      if (!modules.get(row, col)) continue;
      for (let y = 0; y < scale; y += 1) {
        const start = (offsetY + row * scale + y) * width + offsetX + col * scale;
        luma.fill(16, start, start + scale);
      }
    }
  }
  const chroma = Buffer.alloc((width / 2) * (height / 2), 128);
  const frame = Buffer.concat([Buffer.from('FRAME\n'), luma, chroma, chroma]);
  const dir = join(tmpdir(), 'gartway-quest-kamera');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'qr-bastei.y4m');
  const head = Buffer.from(`YUV4MPEG2 W${width} H${height} F5:1 Ip A1:1 C420jpeg\n`);
  writeFileSync(file, Buffer.concat([head, frame, frame, frame]));
  return file;
}

/** Merkt sich jede Kamera, die die Seite öffnet, um später zu prüfen, dass sie aus ist. */
export async function watchCamera(page: Page) {
  await page.addInitScript(() => {
    const streams: MediaStream[] = [];
    (window as unknown as { gqStreams: MediaStream[] }).gqStreams = streams;
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints);
      streams.push(stream);
      return stream;
    };
  });
}

export function cameraState(page: Page) {
  return page.evaluate(() => {
    const streams = (window as unknown as { gqStreams: MediaStream[] }).gqStreams;
    const tracks = streams.flatMap((stream) => stream.getTracks());
    return {
      opened: tracks.length,
      live: tracks.filter((track) => track.readyState === 'live').length,
    };
  });
}
