import { mkdirSync, writeFileSync } from 'node:fs';
import { isMain } from '../lib/platform.ts';
import { readInventory, readSbom } from './inventory.ts';
import { describesThisSystem } from './system.ts';
import { thirdPartyMarkdown } from './third-party.ts';

/**
 * Schreibt THIRD_PARTY_LICENSES.md und die Stücklisten in docs/sbom/ neu.
 * Nach jeder Änderung an den Abhängigkeiten aufrufen, `pnpm licenses:check` prüft es.
 * Nur unter Linux auf x64 mit glibc, denn die Dateien beschreiben die Pakete dort.
 */
export const OUTPUTS = {
  thirdParty: 'THIRD_PARTY_LICENSES.md',
  sbomRuntime: 'docs/sbom/gartway-quest-laufzeit.cdx.json',
  sbomTooling: 'docs/sbom/gartway-quest-werkzeuge.cdx.json',
};

if (isMain(import.meta.url)) {
  if (!describesThisSystem()) {
    console.error(
      'Liste und Stücklisten beschreiben die Pakete unter Linux auf x64 mit glibc, dem System der Abbilder. Dort neu schreiben, etwa in einem Klon im Container mit dem Node-Abbild aus dem Dockerfile.',
    );
    process.exit(1);
  }
  const runtime = readInventory('runtime');
  const tooling = readInventory('tooling');
  mkdirSync('docs/sbom', { recursive: true });
  writeFileSync(OUTPUTS.thirdParty, thirdPartyMarkdown(runtime, tooling));
  writeFileSync(OUTPUTS.sbomRuntime, readSbom('runtime'));
  writeFileSync(OUTPUTS.sbomTooling, readSbom('tooling'));
  console.log(
    `Geschrieben: ${OUTPUTS.thirdParty}, ${OUTPUTS.sbomRuntime}, ${OUTPUTS.sbomTooling} (${runtime.size} Laufzeit-Pakete).`,
  );
}
