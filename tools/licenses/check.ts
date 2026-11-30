import { existsSync, readFileSync } from 'node:fs';
import { readInventory, readSbom } from './inventory.ts';
import { isAllowed } from './rules.ts';
import { thirdPartyMarkdown } from './third-party.ts';
import { OUTPUTS } from './write.ts';

const runtime = readInventory('runtime');
const tooling = readInventory('tooling');
const violations: string[] = [];

for (const { name, license, versions } of runtime.values()) {
  if (!isAllowed(name, license, 'runtime')) {
    violations.push(`Laufzeit  ${name}@${versions.join(',')}  ${license}`);
  }
}
for (const { name, license, versions } of tooling.values()) {
  if (runtime.has(name)) continue;
  if (!isAllowed(name, license, 'tooling')) {
    violations.push(`Werkzeug  ${name}@${versions.join(',')}  ${license}`);
  }
}

if (violations.length > 0) {
  console.error('Lizenzprüfung fehlgeschlagen. Nicht erlaubte Lizenzen:');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

// Liste der Drittkomponenten und Stücklisten müssen zum Stand der Abhängigkeiten passen.
const expected: [string, string][] = [
  [OUTPUTS.thirdParty, thirdPartyMarkdown(runtime, tooling)],
  [OUTPUTS.sbomRuntime, readSbom('runtime')],
  [OUTPUTS.sbomTooling, readSbom('tooling')],
];
const stale = expected.filter(
  ([path, content]) => !existsSync(path) || readFileSync(path, 'utf8') !== content,
);
if (stale.length > 0) {
  console.error(
    `Veraltet: ${stale.map(([path]) => path).join(', ')}. Neu schreiben mit pnpm licenses:write.`,
  );
  process.exit(1);
}

console.log(
  `Lizenzprüfung bestanden: ${runtime.size} Laufzeit-Pakete, ${tooling.size} Werkzeug-Pakete, Liste und Stücklisten aktuell.`,
);
