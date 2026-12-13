import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isMain } from '../lib/platform.ts';
import { DEFAULT_SENTENCES_FILE } from './sentences.ts';
import { spokenForm } from './spoken.ts';

/**
 * Nimmt die Sätze für Geräte ohne deutsche Stimme auf. Eingabe ist die Datei,
 * die `pnpm vorlesen:saetze` schreibt. Die Sprachsynthese Piper läuft lokal,
 * kein Text verlässt den Rechner.
 *
 *   PIPER_PYTHON=<Python mit piper-tts 1.8.0> PIPER_MODEL=<de_DE-thorsten-medium.onnx> \
 *     pnpm vorlesen:aufnehmen [saetze.json]
 *
 * Schon vorhandene Aufnahmen bleiben, nicht mehr gebrauchte werden gelöscht.
 */

export const VOICE = {
  name: 'Thorsten (Piper, mittlere Qualität)',
  model: 'de_DE-thorsten-medium.onnx',
  sha256: 'fd270eb3d1ebf91d763f8a0f949b1b1bebdfefaea18c3aaf8577dd34536e064f',
};

const OUTPUT = join(import.meta.dirname, '../../apps/web/public/vorlesen');

/** Dateiname einer Aufnahme: hängt nur von Stimme und gesprochenem Text ab */
export function recordingFile(spoken: string): string {
  return `${createHash('sha256').update(`${VOICE.sha256}\n${spoken}`).digest('hex').slice(0, 16)}.mp3`;
}

// Die Sätze kommen als UTF-8. Unter Windows liest Python sonst in der Codepage
// des Systems, Umlaute und Anführungszeichen kämen verstümmelt bei Piper an.
const SYNTHESIZE = `
import json, sys, wave
sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")
from piper import PiperVoice
voice = PiperVoice.load(sys.argv[1])
for line in sys.stdin:
    job = json.loads(line)
    with wave.open(job["wav"], "wb") as wav_file:
        voice.synthesize_wav(job["text"], wav_file)
    print(job["wav"], flush=True)
`;

function synthesize(python: string, model: string, jobs: Array<{ text: string; wav: string }>) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(python, ['-c', SYNTHESIZE, model], {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });
    let done = 0;
    child.stdout.on('data', (chunk: Buffer) => {
      const before = done;
      done += chunk.toString().split('\n').filter(Boolean).length;
      if (Math.floor(done / 50) > Math.floor(before / 50) || done === jobs.length) {
        console.log(`${done} von ${jobs.length} aufgenommen`);
      }
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Piper endete mit ${code}`));
    });
    for (const job of jobs) child.stdin.write(`${JSON.stringify(job)}\n`);
    child.stdin.end();
  });
}

function encode(wav: string, mp3: string) {
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    wav,
    '-ac',
    '1',
    '-ar',
    '22050',
    '-codec:a',
    'libmp3lame',
    '-b:a',
    '32k',
    '-map_metadata',
    '-1',
    '-id3v2_version',
    '0',
    '-write_id3v1',
    '0',
    mp3,
  ]);
}

async function main() {
  const input = process.argv[2] ?? DEFAULT_SENTENCES_FILE;
  const model = process.env.PIPER_MODEL;
  if (!model) {
    throw new Error('Aufruf: PIPER_MODEL=<Stimme.onnx> pnpm vorlesen:aufnehmen [saetze.json]');
  }
  const digest = createHash('sha256').update(readFileSync(model)).digest('hex');
  if (digest !== VOICE.sha256) {
    throw new Error(`${model} ist nicht die geprüfte Stimme ${VOICE.model} (SHA-256 ${digest})`);
  }
  const variants = JSON.parse(readFileSync(input, 'utf8')) as Record<string, string[]>;
  const sentences = [...new Set(Object.values(variants).flat())].sort((a, b) =>
    a.localeCompare(b, 'de'),
  );

  const index: Record<string, string> = {};
  const jobs: Array<{ text: string; wav: string; mp3: string }> = [];
  const work = mkdtempSync(join(tmpdir(), 'vorlesen-'));
  mkdirSync(OUTPUT, { recursive: true });
  const existing = new Set(readdirSync(OUTPUT).filter((name) => name.endsWith('.mp3')));
  for (const sentence of sentences) {
    const spoken = spokenForm(sentence);
    const file = recordingFile(spoken);
    index[sentence] = file;
    if (!existing.has(file) && !jobs.some((job) => job.mp3 === file)) {
      jobs.push({ text: spoken, wav: join(work, file.replace('.mp3', '.wav')), mp3: file });
    }
  }

  if (jobs.length > 0) {
    await synthesize(process.env.PIPER_PYTHON ?? 'python3', model, jobs);
    for (const job of jobs) encode(job.wav, join(OUTPUT, job.mp3));
  }
  rmSync(work, { recursive: true, force: true });

  const used = new Set(Object.values(index));
  for (const name of existing) {
    if (!used.has(name)) rmSync(join(OUTPUT, name));
  }
  writeFileSync(
    join(OUTPUT, 'index.json'),
    `${JSON.stringify({ voice: VOICE.name, sentences: index }, null, 2)}\n`,
  );
  const bytes = [...used].reduce((sum, name) => sum + statSync(join(OUTPUT, name)).size, 0);
  console.log(
    `${sentences.length} Sätze, ${used.size} Aufnahmen, davon ${jobs.length} neu, zusammen ${(bytes / 1e6).toFixed(2)} MB`,
  );
}

if (isMain(import.meta.url)) {
  await main();
}
