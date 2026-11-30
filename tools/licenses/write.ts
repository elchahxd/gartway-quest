import { mkdirSync, writeFileSync } from 'node:fs';
import { readInventory, readSbom } from './inventory.ts';
import { thirdPartyMarkdown } from './third-party.ts';

/**
 * Schreibt THIRD_PARTY_LICENSES.md und die Stücklisten in docs/sbom/ neu.
 * Nach jeder Änderung an den Abhängigkeiten aufrufen, `pnpm licenses:check` prüft es.
 */
export const OUTPUTS = {
  thirdParty: 'THIRD_PARTY_LICENSES.md',
  sbomRuntime: 'docs/sbom/gartway-quest-laufzeit.cdx.json',
  sbomTooling: 'docs/sbom/gartway-quest-werkzeuge.cdx.json',
};

if (import.meta.url === `file://${process.argv[1]}`) {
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
