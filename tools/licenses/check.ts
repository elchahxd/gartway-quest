import { existsSync, readFileSync } from 'node:fs';
import { readInventory, readSbom } from './inventory.ts';
import { isAllowed } from './rules.ts';
import {
  comparableMarkdown,
  comparableSbom,
  describesThisSystem,
  platformPackages,
} from './system.ts';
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
// Sie beschreiben Linux auf x64 mit glibc. Auf anderen Systemen installiert pnpm von den
// Paketen mit Binärdatei andere Fassungen, verglichen wird dort ohne diese Pakete.
const skip = describesThisSystem()
  ? undefined
  : platformPackages(readFileSync('pnpm-lock.yaml', 'utf8'));
const markdown = (text: string) => (skip ? comparableMarkdown(text, skip) : text);
const sbom = (text: string) => (skip ? comparableSbom(text, skip) : text);
const expected: [string, string, (text: string) => string][] = [
  [OUTPUTS.thirdParty, thirdPartyMarkdown(runtime, tooling), markdown],
  [OUTPUTS.sbomRuntime, readSbom('runtime'), sbom],
  [OUTPUTS.sbomTooling, readSbom('tooling'), sbom],
];
const stale = expected.filter(
  ([path, content, comparable]) =>
    !existsSync(path) || comparable(readFileSync(path, 'utf8')) !== comparable(content),
);
if (stale.length > 0) {
  console.error(
    `Veraltet: ${stale.map(([path]) => path).join(', ')}. Neu schreiben mit pnpm licenses:write.`,
  );
  process.exit(1);
}

console.log(
  `Lizenzprüfung bestanden: ${runtime.size} Laufzeit-Pakete, ${tooling.size} Werkzeug-Pakete, Liste und Stücklisten aktuell${skip ? ', verglichen ohne die Pakete, die es je System gibt' : ''}.`,
);
