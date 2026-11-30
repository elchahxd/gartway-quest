import type { Component } from './inventory.ts';

/**
 * Komponenten außerhalb von npm, die mit den Abbildern oder auf dem Server laufen,
 * oder deren Daten im Build stecken. Versionen wie in Dockerfile und compose.yaml.
 */
export const OUTSIDE_NPM: { name: string; version: string; license: string; use: string }[] = [
  {
    name: 'Node.js',
    version: '26.13.1',
    license: 'MIT und weitere freie Lizenzen gebündelter Teile',
    use: 'Laufzeit der API, Abbild `node:26.13.1-trixie-slim`',
  },
  {
    name: 'Debian GNU/Linux',
    version: '13 (trixie), slim',
    license: 'verschiedene freie Lizenzen je Paket, siehe /usr/share/doc im Abbild',
    use: 'Grundlage des Abbilds der API',
  },
  {
    name: 'Caddy',
    version: '2.11.9',
    license: 'Apache-2.0',
    use: 'Webserver und TLS, Abbild `caddy:2.11.9-alpine`',
  },
  {
    name: 'PostgreSQL',
    version: '18.7',
    license: 'PostgreSQL',
    use: 'Datenbank, Abbild `postgres:18.7-alpine`',
  },
  {
    name: 'Alpine Linux',
    version: 'wie in den Abbildern von Caddy und PostgreSQL',
    license: 'verschiedene freie Lizenzen je Paket',
    use: 'Grundlage der Abbilder von Caddy und PostgreSQL',
  },
  {
    name: 'Natural Earth',
    version: '5.1.2',
    license: 'gemeinfrei',
    use: 'Umrisse der Sachsen-Karte, aufbereitet im Build (`tools/map/prepare.ts`)',
  },
  {
    name: 'age',
    version: 'aus der Paketquelle des Servers',
    license: 'BSD-3-Clause',
    use: 'Verschlüsselung der Sicherung auf dem Server (`deploy/backup.sh`)',
  },
  {
    name: 'k6',
    version: '2.4.0',
    license: 'AGPL-3.0-only',
    use: 'nur für Lasttests, Abbild `grafana/k6:2.4.0`, nicht ausgeliefert (`tools/last/`)',
  },
  {
    name: 'Thorsten-Voice, Datensatz',
    version: '2022.10',
    license: 'CC0-1.0',
    use: 'Stimme der Aufnahmen zum Vorlesen, gesprochen von Thorsten Müller, veröffentlicht von Thorsten Müller und Dominik Kreutz (zenodo.org/records/7265581)',
  },
  {
    name: 'Piper-Stimme `de_DE-thorsten-medium`',
    version: 'SHA-256 fd270eb3d1ebf91d763f8a0f949b1b1bebdfefaea18c3aaf8577dd34536e064f',
    license:
      'MIT (Sammlung `rhasspy/piper-voices`), trainiert nur mit CC0-Daten: Thorsten-Voice und das Grundmodell `nl_BE-rdh-medium`',
    use: 'erzeugt die Aufnahmen in `apps/web/public/vorlesen/` lokal mit `tools/speech/record.ts`, nicht ausgeliefert',
  },
  {
    name: 'Piper (`piper-tts`)',
    version: '1.8.0',
    license: 'GPL-3.0-or-later, enthält espeak-ng (GPL-3.0-or-later) für die Aussprache',
    use: 'Sprachsynthese, nur lokal zum Erzeugen der Aufnahmen, nicht ausgeliefert',
  },
  {
    name: 'FFmpeg mit LAME',
    version: 'aus der Paketquelle des Rechners',
    license: 'LGPL-2.1-or-later und GPL-2.0-or-later je nach Bau',
    use: 'wandelt die Aufnahmen in MP3, nur lokal, nicht ausgeliefert',
  },
  {
    name: 'reuse',
    version: '6.3',
    license: 'GPL-3.0-or-later',
    use: 'nur zur Prüfung der Lizenzangaben, nicht ausgeliefert',
  },
];

const cell = (text: string) =>
  text
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '\\|')
    .trim() || '–';

function table(components: Map<string, Component>) {
  const rows = [...components.values()].map(
    (c) =>
      `| ${cell(c.name)} | ${cell(c.versions.join(', '))} | ${cell(c.license)} | ${cell(c.author)} | ${cell(c.homepage)} |`,
  );
  return [
    '| Paket | Version | Lizenz | Urheber | Quelle |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
  ];
}

/** Inhalt von THIRD_PARTY_LICENSES.md, getrennt nach Laufzeit und Build. */
export function thirdPartyMarkdown(
  runtime: Map<string, Component>,
  tooling: Map<string, Component>,
): string {
  const buildOnly = new Map([...tooling].filter(([name]) => !runtime.has(name)));
  return [
    '# Lizenzen von Drittkomponenten',
    '',
    'Erzeugt mit `pnpm licenses:write`, nicht von Hand bearbeiten. `pnpm licenses:check` prüft, dass die Liste zum Stand von `pnpm-lock.yaml` passt und jede Lizenz erlaubt ist (Regeln in `tools/licenses/rules.ts`, Begründung in `docs/abhaengigkeiten.md`).',
    '',
    '- **Laufzeit**: wird im Browser oder in der API ausgeliefert.',
    '- **Build und Prüfung**: dient nur zum Bauen, Prüfen und Testen und wird nicht ausgeliefert.',
    '',
    'Die Aufnahmen zum Vorlesen in `apps/web/public/vorlesen/` stehen wie die übrigen eigenen Inhalte unter CC BY-SA 4.0. Die Stimme stammt aus dem Datensatz Thorsten-Voice (CC0-1.0), das Modell aus der Sammlung `rhasspy/piper-voices` (MIT). Die Synthese lief lokal, ausgeliefert werden nur die Aufnahmen.',
    '',
    'Die Lizenztexte und Urheberhinweise der Laufzeit-Pakete bleiben in jeder Auslieferung erhalten. Die Oberfläche liefert sie unter `/lizenzen/dritte.md` (gebündelte Module) und `/lizenzen/weitere.md` (Schriften und Service Worker) mit, beide entstehen beim Bau. Das Abbild der API enthält `lizenzen/dritte.md` mit dem Lizenztext jedes ausgelieferten Pakets, erzeugt beim Bau mit `tools/licenses/notices.ts`, dazu `LICENSES/`. Die Stückliste im Format CycloneDX steht in `docs/sbom/`.',
    '',
    '## Außerhalb von npm',
    '',
    '| Komponente | Version | Lizenz | Verwendung |',
    '| --- | --- | --- | --- |',
    ...OUTSIDE_NPM.map((c) => `| ${c.name} | ${c.version} | ${c.license} | ${c.use} |`),
    '',
    `## Laufzeit (${runtime.size} Pakete)`,
    '',
    ...table(runtime),
    '',
    `## Build und Prüfung (${buildOnly.size} Pakete)`,
    '',
    ...table(buildOnly),
    '',
  ].join('\n');
}
