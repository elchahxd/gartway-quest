# Lizenzen von Drittkomponenten

Erzeugt mit `pnpm licenses:write`, nicht von Hand bearbeiten. `pnpm licenses:check` prüft, dass die Liste zum Stand von `pnpm-lock.yaml` passt und jede Lizenz erlaubt ist (Regeln in `tools/licenses/rules.ts`, Begründung in `docs/abhaengigkeiten.md`).

- **Laufzeit**: wird im Browser oder in der API ausgeliefert.
- **Build und Prüfung**: dient nur zum Bauen, Prüfen und Testen und wird nicht ausgeliefert.

Die Aufnahmen zum Vorlesen in `apps/web/public/vorlesen/` stehen wie die übrigen eigenen Inhalte unter CC BY-SA 4.0. Die Stimme stammt aus dem Datensatz Thorsten-Voice (CC0-1.0), das Modell aus der Sammlung `rhasspy/piper-voices` (MIT). Die Synthese lief lokal, ausgeliefert werden nur die Aufnahmen.

Die Lizenztexte und Urheberhinweise der Laufzeit-Pakete bleiben in jeder Auslieferung erhalten. Die Oberfläche liefert sie unter `/lizenzen/dritte.md` (gebündelte Module) und `/lizenzen/weitere.md` (Schriften und Service Worker) mit, beide entstehen beim Bau. Das Abbild der API enthält `lizenzen/dritte.md` mit dem Lizenztext jedes ausgelieferten Pakets, erzeugt beim Bau mit `tools/licenses/notices.ts`, dazu `LICENSES/`. Die Stückliste im Format CycloneDX steht in `docs/sbom/`.

## Außerhalb von npm

| Komponente | Version | Lizenz | Verwendung |
| --- | --- | --- | --- |
| Node.js | 26.13.1 | MIT und weitere freie Lizenzen gebündelter Teile | Laufzeit der API, Abbild `node:26.13.1-trixie-slim` |
| Debian GNU/Linux | 13 (trixie), slim | verschiedene freie Lizenzen je Paket, siehe /usr/share/doc im Abbild | Grundlage des Abbilds der API |
| Caddy | 2.11.9 | Apache-2.0 | Webserver und TLS, Abbild `caddy:2.11.9-alpine` |
| PostgreSQL | 18.7 | PostgreSQL | Datenbank, Abbild `postgres:18.7-alpine` |
| Alpine Linux | wie in den Abbildern von Caddy und PostgreSQL | verschiedene freie Lizenzen je Paket | Grundlage der Abbilder von Caddy und PostgreSQL |
| Natural Earth | 5.1.2 | gemeinfrei | Umrisse der Sachsen-Karte, aufbereitet im Build (`tools/map/prepare.ts`) |
| age | aus der Paketquelle des Servers | BSD-3-Clause | Verschlüsselung der Sicherung auf dem Server (`deploy/backup.sh`) |
| k6 | 2.4.0 | AGPL-3.0-only | nur für Lasttests, Abbild `grafana/k6:2.4.0`, nicht ausgeliefert (`tools/last/`) |
| Thorsten-Voice, Datensatz | 2022.10 | CC0-1.0 | Stimme der Aufnahmen zum Vorlesen, gesprochen von Thorsten Müller, veröffentlicht von Thorsten Müller und Dominik Kreutz (zenodo.org/records/7265581) |
| Piper-Stimme `de_DE-thorsten-medium` | SHA-256 fd270eb3d1ebf91d763f8a0f949b1b1bebdfefaea18c3aaf8577dd34536e064f | MIT (Sammlung `rhasspy/piper-voices`), trainiert nur mit CC0-Daten: Thorsten-Voice und das Grundmodell `nl_BE-rdh-medium` | erzeugt die Aufnahmen in `apps/web/public/vorlesen/` lokal mit `tools/speech/record.ts`, nicht ausgeliefert |
| Piper (`piper-tts`) | 1.8.0 | GPL-3.0-or-later, enthält espeak-ng (GPL-3.0-or-later) für die Aussprache | Sprachsynthese, nur lokal zum Erzeugen der Aufnahmen, nicht ausgeliefert |
| FFmpeg mit LAME | aus der Paketquelle des Rechners | LGPL-2.1-or-later und GPL-2.0-or-later je nach Bau | wandelt die Aufnahmen in MP3, nur lokal, nicht ausgeliefert |
| reuse | 6.3 | GPL-3.0-or-later | nur zur Prüfung der Lizenzangaben, nicht ausgeliefert |

## Laufzeit (129 Pakete)

| Paket | Version | Lizenz | Urheber | Quelle |
| --- | --- | --- | --- | --- |
| @fastify/ajv-compiler | 4.0.8 | MIT | Manuel Spigolon | https://github.com/fastify/ajv-compiler#readme |
| @fastify/cookie | 11.1.5 | MIT | James Sumners | https://github.com/fastify/fastify-cookie#readme |
| @fastify/deepmerge | 3.2.4 | MIT | Aras Abbasi | https://github.com/fastify/deepmerge#readme |
| @fastify/error | 4.3.0 | MIT | Tomas Della Vedova | https://github.com/fastify/fastify-error#readme |
| @fastify/fast-json-stringify-compiler | 5.2.0 | MIT | Manuel Spigolon | https://github.com/fastify/fast-json-stringify-compiler#readme |
| @fastify/forwarded | 3.1.2 | MIT | Douglas Christopher Wilson | https://github.com/fastify/forwarded#readme |
| @fastify/merge-json-schemas | 0.2.2 | MIT | Ivan Tymoshenko | https://github.com/fastify/merge-json-schemas#readme |
| @fastify/proxy-addr | 5.1.3 | MIT | Douglas Christopher Wilson | https://github.com/fastify/proxy-addr#readme |
| @fastify/rate-limit | 11.3.0 | MIT | Tomas Della Vedova - @delvedor | https://github.com/fastify/fastify-rate-limit#readme |
| @fastify/swagger | 9.9.5 | MIT | Tomas Della Vedova - @delvedor | https://github.com/fastify/fastify-swagger#readme |
| @fontsource-variable/atkinson-hyperlegible-next | 5.3.0 | OFL-1.1 | Google Inc. | https://fontsource.org/fonts/atkinson-hyperlegible-next |
| @fontsource-variable/fraunces | 5.3.0 | OFL-1.1 | Google Inc. | https://fontsource.org/fonts/fraunces |
| @jsquash/webp | 1.5.0 | Apache-2.0 | Jamie Sinclair | https://github.com/jamsinclair/jSquash#readme |
| @lukeed/ms | 2.0.2 | MIT | Luke Edwards | https://github.com/lukeed/ms#readme |
| @pinojs/redact | 0.4.0 | MIT | Matteo Collina | https://github.com/pinojs/redact#readme |
| @remix-run/route-pattern | 0.22.1 | MIT | – | https://github.com/remix-run/remix/tree/main/packages/route-pattern#readme |
| @resvg/resvg-js | 2.6.2 | MPL-2.0 | – | https://github.com/yisibl/resvg-js#readme |
| @resvg/resvg-js-linux-x64-gnu | 2.6.2 | MPL-2.0 | – | https://github.com/yisibl/resvg-js#readme |
| @tanstack/query-core | 5.108.4 | MIT | tannerlinsley | https://tanstack.com/query |
| @tanstack/react-query | 5.108.4 | MIT | tannerlinsley | https://tanstack.com/query |
| @types/trusted-types | 2.0.7 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/trusted-types |
| abstract-logging | 2.0.1 | MIT | James Sumners | https://github.com/jsumners/abstract-logging#readme |
| ajv | 8.20.0 | MIT | Evgeny Poberezkin | https://ajv.js.org |
| ajv-formats | 3.0.1 | MIT | Evgeny Poberezkin | https://github.com/ajv-validator/ajv-formats#readme |
| ansi-regex | 5.0.1 | MIT | Sindre Sorhus | https://github.com/chalk/ansi-regex#readme |
| ansi-styles | 4.3.0 | MIT | Sindre Sorhus | https://github.com/chalk/ansi-styles#readme |
| atomic-sleep | 1.0.0 | MIT | David Mark Clements | https://github.com/davidmarkclements/atomic-sleep#readme |
| avvio | 9.3.1 | MIT | Matteo Collina | https://github.com/fastify/avvio#readme |
| camelcase | 5.3.1 | MIT | Sindre Sorhus | https://github.com/sindresorhus/camelcase#readme |
| cliui | 6.0.0 | ISC | Ben Coe | https://github.com/yargs/cliui#readme |
| color-convert | 2.0.1 | MIT | Heather Arthur | https://github.com/Qix-/color-convert#readme |
| color-name | 1.1.4 | MIT | DY | https://github.com/colorjs/color-name |
| cookie | 2.0.2 | MIT | Roman Shtylman | https://github.com/jshttp/cookie#readme |
| cookie-es | 3.1.1 | MIT | – | https://github.com/unjs/cookie-es#readme |
| debug | 4.4.3 | MIT | Josh Junon | https://github.com/debug-js/debug#readme |
| decamelize | 1.2.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/decamelize#readme |
| dequal | 2.0.3 | MIT | Luke Edwards | https://github.com/lukeed/dequal#readme |
| dijkstrajs | 1.0.3 | MIT | – | https://github.com/tcort/dijkstrajs |
| drizzle-orm | 0.45.4 | Apache-2.0 | Drizzle Team | https://orm.drizzle.team |
| emoji-regex | 8.0.0 | MIT | Mathias Bynens | https://mths.be/emoji-regex |
| fast-decode-uri-component | 1.0.1 | MIT | Tomas Della Vedova - @delvedor | https://github.com/delvedor/fast-decode-uri-component#readme |
| fast-deep-equal | 3.1.3 | MIT | Evgeny Poberezkin | https://github.com/epoberezkin/fast-deep-equal#readme |
| fast-json-stringify | 7.3.10 | MIT | Matteo Collina | https://github.com/fastify/fast-json-stringify#readme |
| fast-querystring | 1.1.2 | MIT | Yagiz Nizipli | https://github.com/anonrig/fast-querystring#readme |
| fast-uri | 3.1.9, 4.2.4 | BSD-3-Clause | Vincent Le Goff | https://github.com/fastify/fast-uri |
| fastify | 5.12.8 | MIT | Matteo Collina | https://fastify.dev/ |
| fastify-plugin | 6.0.1 | MIT | Tomas Della Vedova - @delvedor | https://github.com/fastify/fastify-plugin#readme |
| fastify-type-provider-zod | 7.0.0 | MIT | turkerd | https://github.com/turkerdev/fastify-type-provider-zod |
| fastq | 1.20.3 | ISC | Matteo Collina | https://github.com/mcollina/fastq#readme |
| fflate | 0.8.3 | MIT | Arjun Barrett | https://101arrowz.github.io/fflate |
| find-my-way | 9.10.2 | MIT | Tomas Della Vedova - @delvedor | https://github.com/delvedor/find-my-way#readme |
| find-up | 4.1.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/find-up#readme |
| framer-motion | 14.14.0 | MIT | Matt Perry | – |
| get-caller-file | 2.0.5 | ISC | Stefan Penner | https://github.com/stefanpenner/get-caller-file#readme |
| idb | 8.0.4 | ISC | Jake Archibald | https://github.com/jakearchibald/idb#readme |
| ip-address | 10.7.6 | MIT | Beau Gunderson | https://github.com/beaugunderson/ip-address#readme |
| ipaddr.js | 2.5.0 | MIT | whitequark | https://github.com/whitequark/ipaddr.js#readme |
| is-fullwidth-code-point | 3.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/is-fullwidth-code-point#readme |
| json-schema-ref-resolver | 3.0.1 | MIT | Ivan Tymoshenko | https://github.com/fastify/json-schema-ref-resolver#readme |
| json-schema-resolver | 3.0.0 | MIT | Manuel Spigolon | https://github.com/Eomm/json-schema-resolver#readme |
| json-schema-traverse | 1.0.0 | MIT | Evgeny Poberezkin | https://github.com/epoberezkin/json-schema-traverse#readme |
| jsqr | 1.4.0 | Apache-2.0 | – | https://github.com/cozmo/jsQR#readme |
| light-my-request | 6.8.1 | BSD-3-Clause | Tomas Della Vedova - @delvedor | https://github.com/fastify/light-my-request#readme |
| locate-path | 5.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/locate-path#readme |
| motion | 14.14.0 | MIT | Matt Perry | https://github.com/motiondivision/motion#readme |
| motion-dom | 14.14.0 | MIT | Matt Perry | https://github.com/motiondivision/motion#readme |
| motion-utils | 14.7.0 | MIT | Matt Perry | https://github.com/motiondivision/motion#readme |
| ms | 2.1.3 | MIT | – | https://github.com/vercel/ms#readme |
| on-exit-leak-free | 2.1.2 | MIT | Matteo Collina | https://github.com/mcollina/on-exit-or-gc#readme |
| openapi-types | 12.1.3 | MIT | Joseph Spencer | https://github.com/kogosoftwarellc/open-api/tree/master/packages/openapi-types#readme |
| p-limit | 2.3.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/p-limit#readme |
| p-locate | 4.1.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/p-locate#readme |
| p-try | 2.2.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/p-try#readme |
| path-exists | 4.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/path-exists#readme |
| pg | 8.23.1 | MIT | Brian Carlson | https://github.com/brianc/node-postgres |
| pg-cloudflare | 1.4.1 | MIT | – | https://github.com/brianc/node-postgres#readme |
| pg-connection-string | 2.14.1 | MIT | Blaine Bublitz | https://github.com/brianc/node-postgres/tree/master/packages/pg-connection-string |
| pg-int8 | 1.0.1 | ISC | – | https://github.com/charmander/pg-int8#readme |
| pg-pool | 3.14.0 | MIT | Brian M. Carlson | https://github.com/brianc/node-postgres/tree/master/packages/pg-pool#readme |
| pg-protocol | 1.16.1 | MIT | – | https://github.com/brianc/node-postgres#readme |
| pg-types | 2.2.0 | MIT | Brian M. Carlson | https://github.com/brianc/node-pg-types |
| pgpass | 1.0.5 | MIT | Hannes Hörl | https://github.com/hoegaarden/pgpass#readme |
| pino | 10.4.0 | MIT | Matteo Collina | https://getpino.io |
| pino-abstract-transport | 3.0.0 | MIT | Matteo Collina | https://github.com/pinojs/pino-abstract-transport#readme |
| pino-std-serializers | 7.1.0 | MIT | James Sumners | https://github.com/pinojs/pino-std-serializers#readme |
| pngjs | 5.0.0 | MIT | – | https://github.com/lukeapage/pngjs |
| postgres-array | 2.0.0 | MIT | Ben Drucker | https://github.com/bendrucker/postgres-array#readme |
| postgres-bytea | 1.0.1 | MIT | Ben Drucker | https://github.com/bendrucker/postgres-bytea#readme |
| postgres-date | 1.0.7 | MIT | Ben Drucker | https://github.com/bendrucker/postgres-date#readme |
| postgres-interval | 1.2.0 | MIT | Ben Drucker | https://github.com/bendrucker/postgres-interval#readme |
| process-warning | 5.1.1 | MIT | Tomas Della Vedova | https://github.com/fastify/fastify-warning#readme |
| qrcode | 1.5.4 | MIT | Ryan Day | http://github.com/soldair/node-qrcode |
| quick-format-unescaped | 4.0.4 | MIT | David Mark Clements | https://github.com/davidmarkclements/quick-format#readme |
| react | 19.3.1 | MIT | – | https://react.dev/ |
| react-dom | 19.3.1 | MIT | – | https://react.dev/ |
| react-router | 8.5.3 | MIT | Remix Software | https://github.com/remix-run/react-router#readme |
| real-require | 1.0.0 | MIT | Paolo Insogna | https://github.com/pinojs/real-require |
| require-directory | 2.1.1 | MIT | Troy Goode | https://github.com/troygoode/node-require-directory/ |
| require-from-string | 2.0.2 | MIT | Vsevolod Strukchinsky | https://github.com/floatdrop/require-from-string#readme |
| require-main-filename | 2.0.0 | ISC | Ben Coe | https://github.com/yargs/require-main-filename#readme |
| ret | 0.5.1 | MIT | fent | https://github.com/fent/ret.js#readme |
| reusify | 1.1.0 | MIT | Matteo Collina | https://github.com/mcollina/reusify#readme |
| rfdc | 1.4.1 | MIT | David Mark Clements | https://github.com/davidmarkclements/rfdc#readme |
| safe-regex2 | 5.1.2 | MIT | James Halliday | https://github.com/fastify/safe-regex2 |
| safe-stable-stringify | 2.5.0 | MIT | Ruben Bridgewater | https://github.com/BridgeAR/safe-stable-stringify#readme |
| scheduler | 0.28.0 | MIT | – | https://react.dev/ |
| secure-json-parse | 4.1.1 | BSD-3-Clause | Eran Hammer | https://github.com/fastify/secure-json-parse#readme |
| semver | 7.8.6 | ISC | GitHub Inc. | https://github.com/npm/node-semver#readme |
| set-blocking | 2.0.0 | ISC | Ben Coe | https://github.com/yargs/set-blocking#readme |
| set-cookie-parser | 3.2.3 | MIT | Nathan Friedly | https://github.com/nfriedly/set-cookie-parser |
| sonic-boom | 4.2.1 | MIT | Matteo Collina | https://github.com/pinojs/sonic-boom#readme |
| split2 | 4.2.0 | ISC | Matteo Collina | https://github.com/mcollina/split2#readme |
| string-width | 4.2.3 | MIT | Sindre Sorhus | https://github.com/sindresorhus/string-width#readme |
| strip-ansi | 6.0.1 | MIT | Sindre Sorhus | https://github.com/chalk/strip-ansi#readme |
| thread-stream | 4.2.1 | MIT | Matteo Collina | https://github.com/mcollina/thread-stream#readme |
| toad-cache | 3.7.4 | MIT | Igor Savin | https://github.com/kibertoad/toad-cache |
| tslib | 2.9.1 | 0BSD | Microsoft Corp. | https://www.typescriptlang.org/ |
| uuid | 14.0.3 | MIT | – | https://github.com/uuidjs/uuid#readme |
| wasm-feature-detect | 1.10.1 | Apache-2.0 | Surma | https://github.com/GoogleChromeLabs/wasm-feature-detect#readme |
| which-module | 2.0.1 | ISC | nexdrew | https://github.com/nexdrew/which-module#readme |
| workbox-core | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-window | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| wrap-ansi | 6.2.0 | MIT | Sindre Sorhus | https://github.com/chalk/wrap-ansi#readme |
| xtend | 4.0.2 | MIT | Raynos | https://github.com/Raynos/xtend |
| y18n | 4.0.3 | ISC | Ben Coe | https://github.com/yargs/y18n |
| yaml | 2.9.1 | ISC | Eemeli Aro | https://eemeli.org/yaml/ |
| yargs | 15.4.1 | MIT | – | https://yargs.js.org/ |
| yargs-parser | 18.1.3 | ISC | Ben Coe | https://github.com/yargs/yargs-parser#readme |
| zod | 4.6.7 | MIT | Colin McDonnell | https://zod.dev |

## Build und Prüfung (488 Pakete)

| Paket | Version | Lizenz | Urheber | Quelle |
| --- | --- | --- | --- | --- |
| @apideck/better-ajv-errors | 0.3.7 | MIT | Apideck | https://github.com/apideck-libraries/better-ajv-errors#readme |
| @axe-core/playwright | 4.14.1 | MPL-2.0 | – | https://github.com/dequelabs/axe-core-npm#readme |
| @babel/code-frame | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-code-frame |
| @babel/compat-data | 7.29.7 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/core | 7.29.13 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-core |
| @babel/generator | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-generator |
| @babel/helper-annotate-as-pure | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-annotate-as-pure |
| @babel/helper-compilation-targets | 7.29.13 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/helper-create-class-features-plugin | 7.29.13 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/helper-create-regexp-features-plugin | 7.29.14 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/helper-define-polyfill-provider | 0.6.8 | MIT | – | https://github.com/babel/babel-polyfills#readme |
| @babel/helper-globals | 7.29.7 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/helper-member-expression-to-functions | 7.29.14 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-member-expression-to-functions |
| @babel/helper-module-imports | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-module-imports |
| @babel/helper-module-transforms | 7.29.14 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-module-transforms |
| @babel/helper-optimise-call-expression | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-optimise-call-expression |
| @babel/helper-plugin-utils | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-plugin-utils |
| @babel/helper-remap-async-to-generator | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-remap-async-to-generator |
| @babel/helper-replace-supers | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-replace-supers |
| @babel/helper-skip-transparent-expression-wrappers | 7.29.13 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/helper-string-parser | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-string-parser |
| @babel/helper-validator-identifier | 7.29.7 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/helper-validator-option | 7.29.7 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/helper-wrap-function | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helper-wrap-function |
| @babel/helpers | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-helpers |
| @babel/parser | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-parser |
| @babel/plugin-bugfix-firefox-class-in-computed-class-key | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-bugfix-firefox-class-in-computed-class-key |
| @babel/plugin-bugfix-safari-class-field-initializer-scope | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-bugfix-safari-class-field-initializer-scope |
| @babel/plugin-bugfix-safari-id-destructuring-collision-in-function-expression | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-bugfix-safari-id-destructuring-collision-in-function-expression |
| @babel/plugin-bugfix-safari-rest-destructuring-rhs-array | 7.29.13 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-bugfix-safari-rest-destructuring-rhs-array |
| @babel/plugin-bugfix-v8-spread-parameters-in-optional-chaining | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-bugfix-v8-spread-parameters-in-optional-chaining |
| @babel/plugin-bugfix-v8-static-class-fields-redefine-readonly | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-bugfix-v8-static-class-fields-redefine-readonly |
| @babel/plugin-proposal-private-property-in-object | 7.21.0-placeholder-for-preset-env.2 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-proposal-private-property-in-object |
| @babel/plugin-syntax-import-assertions | 7.29.7 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/plugin-syntax-import-attributes | 7.29.7 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/plugin-syntax-unicode-sets-regex | 7.18.6 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-syntax-unicode-sets-regex |
| @babel/plugin-transform-arrow-functions | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-arrow-functions |
| @babel/plugin-transform-async-generator-functions | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-async-generator-functions |
| @babel/plugin-transform-async-to-generator | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-async-to-generator |
| @babel/plugin-transform-block-scoped-functions | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-block-scoped-functions |
| @babel/plugin-transform-block-scoping | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-block-scoping |
| @babel/plugin-transform-class-properties | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-class-properties |
| @babel/plugin-transform-class-static-block | 7.29.14 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-class-static-block |
| @babel/plugin-transform-classes | 7.29.11 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-classes |
| @babel/plugin-transform-computed-properties | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-computed-properties |
| @babel/plugin-transform-destructuring | 7.29.13 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-destructuring |
| @babel/plugin-transform-dotall-regex | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-dotall-regex |
| @babel/plugin-transform-duplicate-keys | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-duplicate-keys |
| @babel/plugin-transform-duplicate-named-capturing-groups-regex | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-duplicate-named-capturing-groups-regex |
| @babel/plugin-transform-dynamic-import | 7.29.7 | MIT | The Babel Team | https://github.com/babel/babel#readme |
| @babel/plugin-transform-explicit-resource-management | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-explicit-resource-management |
| @babel/plugin-transform-exponentiation-operator | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-exponentiation-operator |
| @babel/plugin-transform-export-namespace-from | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-export-namespace-from |
| @babel/plugin-transform-for-of | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-for-of |
| @babel/plugin-transform-function-name | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-function-name |
| @babel/plugin-transform-json-strings | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-json-strings |
| @babel/plugin-transform-literals | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-literals |
| @babel/plugin-transform-logical-assignment-operators | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-logical-assignment-operators |
| @babel/plugin-transform-member-expression-literals | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-member-expression-literals |
| @babel/plugin-transform-modules-amd | 7.29.14 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-modules-amd |
| @babel/plugin-transform-modules-commonjs | 7.29.14 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-modules-commonjs |
| @babel/plugin-transform-modules-systemjs | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-modules-systemjs |
| @babel/plugin-transform-modules-umd | 7.29.14 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-modules-umd |
| @babel/plugin-transform-named-capturing-groups-regex | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-named-capturing-groups-regex |
| @babel/plugin-transform-new-target | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-new-target |
| @babel/plugin-transform-nullish-coalescing-operator | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-nullish-coalescing-operator |
| @babel/plugin-transform-numeric-separator | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-numeric-separator |
| @babel/plugin-transform-object-rest-spread | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-object-rest-spread |
| @babel/plugin-transform-object-super | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-object-super |
| @babel/plugin-transform-optional-catch-binding | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-optional-catch-binding |
| @babel/plugin-transform-optional-chaining | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-optional-chaining |
| @babel/plugin-transform-parameters | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-parameters |
| @babel/plugin-transform-private-methods | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-private-methods |
| @babel/plugin-transform-private-property-in-object | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-private-property-in-object |
| @babel/plugin-transform-property-literals | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-property-literals |
| @babel/plugin-transform-regenerator | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-regenerator |
| @babel/plugin-transform-regexp-modifiers | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-regexp-modifiers |
| @babel/plugin-transform-reserved-words | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-reserved-words |
| @babel/plugin-transform-shorthand-properties | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-shorthand-properties |
| @babel/plugin-transform-spread | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-spread |
| @babel/plugin-transform-sticky-regex | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-sticky-regex |
| @babel/plugin-transform-template-literals | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-template-literals |
| @babel/plugin-transform-typeof-symbol | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-typeof-symbol |
| @babel/plugin-transform-unicode-escapes | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-unicode-escapes |
| @babel/plugin-transform-unicode-property-regex | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-unicode-property-regex |
| @babel/plugin-transform-unicode-regex | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-unicode-regex |
| @babel/plugin-transform-unicode-sets-regex | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-plugin-transform-unicode-sets-regex |
| @babel/preset-env | 7.29.14 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-preset-env |
| @babel/preset-modules | 0.1.6-no-external-plugins | MIT | – | https://github.com/babel/preset-modules#readme |
| @babel/runtime | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-runtime |
| @babel/template | 7.29.7 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-template |
| @babel/traverse | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-traverse |
| @babel/types | 7.29.15 | MIT | The Babel Team | https://babel.dev/docs/en/next/babel-types |
| @bcoe/v8-coverage | 1.0.2 | MIT | Charles Samborski | https://github.com/bcoe/v8-coverage#readme |
| @cacheable/memory | 2.2.0 | MIT | Jared Wray | https://github.com/jaredwray/cacheable#readme |
| @cacheable/utils | 2.5.0 | MIT | Jared Wray | https://github.com/jaredwray/cacheable#readme |
| @drizzle-team/brocli | 0.10.2 | Apache-2.0 | Drizzle Team | https://github.com/drizzle-team/brocli |
| @esbuild-kit/core-utils | 3.3.2 | MIT | Hiroki Osame | https://github.com/esbuild-kit/core-utils#readme |
| @esbuild-kit/esm-loader | 2.6.5 | MIT | Hiroki Osame | https://github.com/esbuild-kit/esm-loader#readme |
| @esbuild/linux-x64 | 0.18.20, 0.25.12, 0.28.2 | MIT | – | https://github.com/evanw/esbuild#readme |
| @eslint-community/eslint-utils | 4.10.1 | MIT | Toru Nagashima | https://github.com/eslint-community/eslint-utils#readme |
| @eslint-community/regexpp | 4.12.3 | MIT | Toru Nagashima | https://github.com/eslint-community/regexpp#readme |
| @eslint/config-array | 0.23.6 | Apache-2.0 | Nicholas C. Zakas | https://github.com/eslint/rewrite/tree/main/packages/config-array#readme |
| @eslint/config-helpers | 0.7.0 | Apache-2.0 | – | https://github.com/eslint/rewrite/tree/main/packages/config-helpers#readme |
| @eslint/core | 1.2.1 | Apache-2.0 | Nicholas C. Zakas | https://github.com/eslint/rewrite/tree/main/packages/core#readme |
| @eslint/js | 10.0.1 | MIT | – | https://eslint.org |
| @eslint/object-schema | 3.0.5 | Apache-2.0 | Nicholas C. Zakas | https://github.com/eslint/rewrite/tree/main/packages/object-schema#readme |
| @eslint/plugin-kit | 0.7.3 | Apache-2.0 | Nicholas C. Zakas | https://github.com/eslint/rewrite/tree/main/packages/plugin-kit#readme |
| @exodus/bytes | 1.16.0 | MIT | Exodus Movement, Inc. | https://github.com/ExodusOSS/bytes |
| @humanfs/core | 0.19.2 | Apache-2.0 | Nicholas C. Zakas | https://github.com/humanwhocodes/humanfs#readme |
| @humanfs/node | 0.16.8 | Apache-2.0 | Nicholas C. Zakas | https://github.com/humanwhocodes/humanfs#readme |
| @humanfs/types | 0.15.0 | Apache-2.0 | Nicholas C. Zakas | https://github.com/humanwhocodes/humanfs#readme |
| @humanwhocodes/module-importer | 1.0.1 | Apache-2.0 | Nicholas C. Zaks | https://github.com/humanwhocodes/module-importer#readme |
| @humanwhocodes/retry | 0.4.3 | Apache-2.0 | Nicholas C. Zaks | https://github.com/humanwhocodes/retry#readme |
| @isaacs/cliui | 9.0.0 | BlueOak-1.0.0 | – | https://github.com/isaacs/cliui#readme |
| @isaacs/nonrecursive-glob-match | 1.1.0 | BlueOak-1.0.0 | – | – |
| @jridgewell/gen-mapping | 0.3.13 | MIT | Justin Ridgewell | https://github.com/jridgewell/sourcemaps/tree/main/packages/gen-mapping |
| @jridgewell/remapping | 2.3.5 | MIT | Justin Ridgewell | https://github.com/jridgewell/sourcemaps/tree/main/packages/remapping |
| @jridgewell/resolve-uri | 3.1.3 | MIT | Justin Ridgewell | https://github.com/jridgewell/resolve-uri#readme |
| @jridgewell/source-map | 0.3.11 | MIT | Justin Ridgewell | https://github.com/jridgewell/sourcemaps/tree/main/packages/source-map |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT | Justin Ridgewell | https://github.com/jridgewell/sourcemaps/tree/main/packages/sourcemap-codec |
| @jridgewell/trace-mapping | 0.3.31 | MIT | Justin Ridgewell | https://github.com/jridgewell/sourcemaps/tree/main/packages/trace-mapping |
| @keyv/bigmap | 1.3.1 | MIT | Jared Wray | https://github.com/jaredwray/keyv |
| @keyv/serialize | 1.1.1 | MIT | Jared Wray | https://github.com/jaredwray/keyv |
| @oxc-project/types | 0.160.0 | MIT | Boshen and oxc contributors | https://oxc.rs |
| @playwright/test | 1.65.1 | Apache-2.0 | Microsoft Corporation | https://playwright.dev |
| @rolldown/binding-linux-x64-gnu | 1.3.4 | MIT | – | https://rolldown.rs/ |
| @rolldown/pluginutils | 1.1.1 | MIT | – | https://github.com/rolldown/plugins/tree/main/packages/pluginutils#readme |
| @rollup/plugin-babel | 6.1.0 | MIT | Rich Harris | https://github.com/rollup/plugins/tree/master/packages/babel#readme |
| @rollup/plugin-node-resolve | 16.0.3 | MIT | Rich Harris | https://github.com/rollup/plugins/tree/master/packages/node-resolve/#readme |
| @rollup/plugin-replace | 6.0.3 | MIT | Rich Harris | https://github.com/rollup/plugins/tree/master/packages/replace#readme |
| @rollup/plugin-terser | 1.0.2 | MIT | Peter Placzek | https://github.com/rollup/plugins/tree/master/packages/terser#readme |
| @rollup/pluginutils | 5.5.1 | MIT | Rich Harris | https://github.com/rollup/plugins/tree/master/packages/pluginutils#readme |
| @rollup/rollup-linux-x64-gnu | 4.68.8 | MIT | Lukas Taegert-Atkinson | https://rollupjs.org/ |
| @testing-library/dom | 10.4.2 | MIT | Kent C. Dodds | https://github.com/testing-library/dom-testing-library#readme |
| @testing-library/react | 16.3.3 | MIT | Kent C. Dodds | https://github.com/testing-library/react-testing-library#readme |
| @trickfilm400/rollup-plugin-off-main-thread | 3.0.0-pre1 | Apache-2.0 | Surma | https://github.com/Trickfilm400/rollup-plugin-off-main-thread#readme |
| @types/aria-query | 5.0.4 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/aria-query |
| @types/chai | 5.2.3 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/chai |
| @types/d3-geo | 3.1.1 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/d3-geo |
| @types/deep-eql | 4.0.2 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/deep-eql |
| @types/esrecurse | 4.3.1 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/esrecurse |
| @types/estree | 1.0.11 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/estree |
| @types/geojson | 7946.0.16 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/geojson |
| @types/json-schema | 7.0.15 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/json-schema |
| @types/node | 26.6.11 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/node |
| @types/pg | 8.23.1 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/pg |
| @types/qrcode | 1.5.6 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/qrcode |
| @types/react | 19.3.3 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react |
| @types/react-dom | 19.3.0 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react-dom |
| @types/resolve | 1.20.2 | MIT | – | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/resolve |
| @typescript-eslint/eslint-plugin | 8.74.0 | MIT | – | https://typescript-eslint.io/packages/eslint-plugin |
| @typescript-eslint/parser | 8.74.0 | MIT | – | https://typescript-eslint.io/packages/parser |
| @typescript-eslint/project-service | 8.74.0 | MIT | – | https://typescript-eslint.io |
| @typescript-eslint/scope-manager | 8.74.0 | MIT | – | https://typescript-eslint.io/packages/scope-manager |
| @typescript-eslint/tsconfig-utils | 8.74.0 | MIT | – | https://typescript-eslint.io |
| @typescript-eslint/type-utils | 8.74.0 | MIT | – | https://typescript-eslint.io |
| @typescript-eslint/types | 8.74.0 | MIT | – | https://typescript-eslint.io |
| @typescript-eslint/typescript-estree | 8.74.0 | MIT | – | https://typescript-eslint.io/packages/typescript-estree |
| @typescript-eslint/utils | 8.74.0 | MIT | – | https://typescript-eslint.io/packages/utils |
| @typescript-eslint/visitor-keys | 8.74.0 | MIT | – | https://typescript-eslint.io |
| @vitejs/plugin-react | 6.3.0 | MIT | Evan You | https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react#readme |
| @vitest/coverage-v8 | 5.1.2 | MIT | Anthony Fu | https://vitest.dev/guide/coverage |
| @vitest/istanbul-lib-coverage | 2.1.1 | MIT | Vitest Team | https://vitest.dev/ |
| @vitest/istanbul-lib-report | 2.1.1 | MIT | Vitest Team | https://vitest.dev |
| @vitest/mocker | 5.1.2 | MIT | – | https://github.com/vitest-dev/vitest/tree/main/packages/mocker |
| @vitest/spy | 5.1.2 | MIT | – | https://vitest.dev/api/mock |
| acorn | 8.19.0 | MIT | – | https://github.com/acornjs/acorn |
| acorn-jsx | 5.3.2 | MIT | – | https://github.com/acornjs/acorn-jsx |
| aria-query | 5.3.0 | Apache-2.0 | Jesse Beach | https://github.com/A11yance/aria-query#readme |
| array-buffer-byte-length | 1.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/array-buffer-byte-length#readme |
| arraybuffer.prototype.slice | 1.0.4 | MIT | Jordan Harband | https://github.com/es-shims/ArrayBuffer.prototype.slice#readme |
| assertion-error | 2.0.1 | MIT | Jake Luer | https://github.com/chaijs/assertion-error#readme |
| ast-v8-to-istanbul | 1.0.8 | MIT | Ari Perkkiö | https://github.com/AriPerkkio/ast-v8-to-istanbul |
| async | 3.2.6 | MIT | Caolan McMahon | https://caolan.github.io/async/ |
| async-function | 1.0.0 | MIT | Jordan Harbamd | https://github.com/ljharb/async-function#readme |
| at-least-node | 1.0.0 | ISC | Ryan Zimmerman | https://github.com/RyanZim/at-least-node#readme |
| available-typed-arrays | 1.0.7 | MIT | Jordan Harband | https://github.com/inspect-js/available-typed-arrays#readme |
| axe-core | 4.14.1 | MPL-2.0 | – | https://www.deque.com/axe/ |
| babel-plugin-polyfill-corejs2 | 0.4.17 | MIT | – | https://github.com/babel/babel-polyfills#readme |
| babel-plugin-polyfill-corejs3 | 0.14.2 | MIT | – | https://github.com/babel/babel-polyfills#readme |
| babel-plugin-polyfill-regenerator | 0.6.8 | MIT | – | https://github.com/babel/babel-polyfills#readme |
| balanced-match | 1.0.2, 4.0.4 | MIT | – | https://github.com/juliangruber/balanced-match#readme |
| baseline-browser-mapping | 2.11.39 | Apache-2.0 | – | https://github.com/web-platform-dx/baseline-browser-mapping#readme |
| bcp-47 | 2.1.2 | MIT | Titus Wormer | https://github.com/wooorm/bcp-47#readme |
| bcp-47-match | 2.0.3 | MIT | Titus Wormer | https://github.com/wooorm/bcp-47-match#readme |
| boolbase | 1.0.0 | ISC | Felix Boehm | https://github.com/fb55/boolbase |
| brace-expansion | 2.1.8, 5.1.0 | MIT | – | https://github.com/juliangruber/brace-expansion#readme |
| browserslist | 4.29.6 | MIT | Andrey Sitnik | https://github.com/browserslist/browserslist#readme |
| buffer-from | 1.1.2 | MIT | – | https://github.com/LinusU/buffer-from#readme |
| cacheable | 2.5.0 | MIT | Jared Wray | https://github.com/jaredwray/cacheable#readme |
| call-bind | 1.0.9 | MIT | Jordan Harband | https://github.com/ljharb/call-bind#readme |
| call-bind-apply-helpers | 1.0.2 | MIT | Jordan Harband | https://github.com/ljharb/call-bind-apply-helpers#readme |
| call-bound | 1.0.4 | MIT | Jordan Harband | https://github.com/ljharb/call-bound#readme |
| caniuse-lite | 1.0.30001828 | CC-BY-4.0 | Ben Briggs | https://github.com/browserslist/caniuse-lite#readme |
| chai | 6.3.0 | MIT | Jake Luer | http://chaijs.com |
| commander | 11.1.0, 2.20.3 | MIT | TJ Holowaychuk | https://github.com/tj/commander.js#readme |
| common-tags | 1.8.2 | MIT | Declan de Wet | https://github.com/zspecza/common-tags |
| convert-source-map | 2.0.0 | MIT | Thorsten Lorenz | https://github.com/thlorenz/convert-source-map |
| core-js-compat | 3.51.0 | MIT | Denis Pushkarev | https://core-js.io |
| cross-spawn | 7.0.6 | MIT | André Cruz | https://github.com/moxystudio/node-cross-spawn |
| crypto-random-string | 2.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/crypto-random-string#readme |
| css-select | 6.0.0 | BSD-2-Clause | Felix Boehm | https://github.com/fb55/css-select#readme |
| css-tree | 2.2.1, 3.2.1 | MIT | Roman Dvornov | https://github.com/csstree/csstree#readme |
| css-what | 7.0.0 | BSD-2-Clause | Felix Böhm | https://github.com/fb55/css-what#readme |
| csso | 5.0.5 | MIT | Sergey Kryzhanovsky | https://github.com/css/csso#readme |
| csstype | 3.2.4 | MIT | Fredrik Nicol | https://github.com/frenic/csstype#readme |
| d3-array | 3.2.5 | ISC | Mike Bostock | https://d3js.org/d3-array/ |
| d3-geo | 3.1.2 | ISC | Mike Bostock | https://d3js.org/d3-geo/ |
| data-urls | 8.0.0 | MIT | Domenic Denicola | https://github.com/jsdom/data-urls#readme |
| data-view-buffer | 1.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/data-view-buffer#readme |
| data-view-byte-length | 1.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/data-view-byte-length#readme |
| data-view-byte-offset | 1.0.1 | MIT | Jordan Harband | https://github.com/inspect-js/data-view-byte-offset#readme |
| decimal.js | 10.6.0 | MIT | Michael Mclaughlin | https://github.com/MikeMcl/decimal.js#readme |
| deep-is | 0.1.4 | MIT | Thorsten Lorenz | https://github.com/thlorenz/deep-is#readme |
| deepmerge | 4.3.1 | MIT | – | https://github.com/TehShrike/deepmerge |
| define-data-property | 1.1.4 | MIT | Jordan Harband | https://github.com/ljharb/define-data-property#readme |
| define-properties | 1.2.1 | MIT | Jordan Harband | https://github.com/ljharb/define-properties#readme |
| detect-libc | 2.1.2 | Apache-2.0 | Lovell Fuller | https://github.com/lovell/detect-libc#readme |
| dom-accessibility-api | 0.5.16 | MIT | – | https://github.com/eps1lon/dom-accessibility-api#readme |
| dom-serializer | 2.0.0 | MIT | Felix Boehm | https://github.com/cheeriojs/dom-serializer#readme |
| domelementtype | 2.3.0 | BSD-2-Clause | Felix Boehm | https://github.com/fb55/domelementtype#readme |
| domhandler | 5.0.3 | BSD-2-Clause | Felix Boehm | https://github.com/fb55/domhandler#readme |
| domutils | 3.2.2 | BSD-2-Clause | Felix Boehm | https://github.com/fb55/domutils#readme |
| drizzle-kit | 0.31.11 | MIT | Drizzle Team | https://orm.drizzle.team |
| dunder-proto | 1.0.1 | MIT | Jordan Harband | https://github.com/es-shims/dunder-proto#readme |
| ejs | 3.1.10 | Apache-2.0 | Matthew Eernisse | https://github.com/mde/ejs |
| electron-to-chromium | 1.5.494 | ISC | Kilian Valkhof | https://github.com/Kilian/electron-to-chromium#readme |
| entities | 4.5.0, 9.0.0 | BSD-2-Clause | Felix Boehm | https://github.com/fb55/entities#readme |
| es-abstract | 1.24.2 | MIT | Jordan Harband | https://github.com/ljharb/es-abstract#readme |
| es-abstract-get | 1.0.0 | MIT | Jordan Harband | https://github.com/ljharb/es-abstract-get#readme |
| es-define-property | 1.0.1 | MIT | Jordan Harband | https://github.com/ljharb/es-define-property#readme |
| es-errors | 1.3.0 | MIT | Jordan Harband | https://github.com/ljharb/es-errors#readme |
| es-module-lexer | 2.3.2 | MIT | Guy Bedford | https://github.com/guybedford/es-module-lexer#readme |
| es-object-atoms | 1.1.2 | MIT | Jordan Harband | https://github.com/ljharb/es-object-atoms#readme |
| es-set-tostringtag | 2.1.0 | MIT | Jordan Harband | https://github.com/es-shims/es-set-tostringtag#readme |
| es-to-primitive | 1.3.4 | MIT | Jordan Harband | https://github.com/ljharb/es-to-primitive#readme |
| esbuild | 0.18.20, 0.25.12, 0.28.2 | MIT | – | https://github.com/evanw/esbuild#readme |
| escalade | 3.2.0 | MIT | Luke Edwards | https://github.com/lukeed/escalade#readme |
| escape-string-regexp | 4.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/escape-string-regexp#readme |
| eslint | 10.15.0 | MIT | Nicholas C. Zakas | https://eslint.org |
| eslint-plugin-react-hooks | 7.1.1 | MIT | – | https://react.dev/ |
| eslint-scope | 9.1.2 | BSD-2-Clause | – | https://github.com/eslint/js/blob/main/packages/eslint-scope/README.md |
| eslint-visitor-keys | 3.4.3, 5.0.1 | Apache-2.0 | Toru Nagashima | https://github.com/eslint/js/blob/main/packages/eslint-visitor-keys/README.md |
| espree | 11.2.0 | BSD-2-Clause | Nicholas C. Zakas | https://github.com/eslint/js/blob/main/packages/espree/README.md |
| esquery | 1.7.0 | BSD-3-Clause | Joel Feenstra | https://github.com/estools/esquery/ |
| esrecurse | 4.3.0 | BSD-2-Clause | – | https://github.com/estools/esrecurse |
| estraverse | 5.3.0 | BSD-2-Clause | – | https://github.com/estools/estraverse |
| estree-walker | 2.0.2, 3.0.3 | MIT | Rich Harris | https://github.com/Rich-Harris/estree-walker#readme |
| esutils | 2.0.3 | BSD-2-Clause | – | https://github.com/estools/esutils |
| eta | 4.6.0 | MIT | Ben Gubler | https://eta.js.org |
| expect-type | 1.4.0 | Apache-2.0 | – | https://github.com/mmkal/expect-type#readme |
| fake-indexeddb | 6.2.8 | Apache-2.0 | Jeremy Scheff | https://github.com/dumbmatter/fakeIndexedDB |
| fast-json-stable-stringify | 2.1.0 | MIT | James Halliday | https://github.com/epoberezkin/fast-json-stable-stringify |
| fast-levenshtein | 2.0.6 | MIT | Ramesh Nair | https://github.com/hiddentao/fast-levenshtein#readme |
| fdir | 6.5.0 | MIT | thecodrr | https://github.com/thecodrr/fdir#readme |
| file-entry-cache | 11.1.5 | MIT | Jared Wray | https://github.com/jaredwray/cacheable#readme |
| filelist | 1.0.6 | Apache-2.0 | Matthew Eernisse | https://github.com/mde/filelist |
| flat-cache | 6.1.23 | MIT | Jared Wray | https://github.com/jaredwray/cacheable#readme |
| flatted | 3.4.4 | ISC | Andrea Giammarchi | https://github.com/WebReflection/flatted#readme |
| for-each | 0.3.5 | MIT | Raynos | https://github.com/Raynos/for-each |
| foreground-child | 3.3.1 | ISC | Isaac Z. Schlueter | https://github.com/tapjs/foreground-child#readme |
| fs-extra | 9.1.0 | MIT | JP Richardson | https://github.com/jprichardson/node-fs-extra |
| function-bind | 1.1.2 | MIT | Raynos | https://github.com/Raynos/function-bind |
| function.prototype.name | 1.2.0 | MIT | Jordan Harband | https://github.com/es-shims/Function.prototype.name#readme |
| functions-have-names | 1.2.3 | MIT | Jordan Harband | https://github.com/inspect-js/functions-have-names#readme |
| generator-function | 2.0.1 | MIT | Jordan Harbamd | https://github.com/TimothyGu/generator-function#readme |
| gensync | 1.0.0-beta.2 | MIT | Logan Smyth | https://github.com/loganfsmyth/gensync |
| get-intrinsic | 1.3.0 | MIT | Jordan Harband | https://github.com/ljharb/get-intrinsic#readme |
| get-own-enumerable-property-symbols | 3.0.2 | ISC | Shahar Or | https://github.com/mightyiam/get-own-enumerable-property-symbols#readme |
| get-proto | 1.0.1 | MIT | Jordan Harband | https://github.com/ljharb/get-proto#readme |
| get-symbol-description | 1.1.0 | MIT | Jordan Harband | https://github.com/inspect-js/get-symbol-description#readme |
| get-tsconfig | 4.14.3 | MIT | Hiroki Osame | https://github.com/privatenumber/get-tsconfig#readme |
| glob | 11.1.0 | BlueOak-1.0.0 | Isaac Z. Schlueter | https://github.com/isaacs/node-glob#readme |
| glob-parent | 6.0.2 | ISC | Gulp Team | https://github.com/gulpjs/glob-parent#readme |
| globals | 17.14.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/globals#readme |
| globalthis | 1.0.4 | MIT | Jordan Harband | https://github.com/ljharb/System.global#readme |
| gopd | 1.2.0 | MIT | Jordan Harband | https://github.com/ljharb/gopd#readme |
| graceful-fs | 4.2.12 | BlueOak-1.0.0 | – | https://github.com/isaacs/node-graceful-fs#readme |
| has-bigints | 1.1.0 | MIT | Jordan Harband | https://github.com/ljharb/has-bigints#readme |
| has-property-descriptors | 1.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/has-property-descriptors#readme |
| has-proto | 1.2.0 | MIT | Jordan Harband | https://github.com/inspect-js/has-proto#readme |
| has-symbols | 1.1.0 | MIT | Jordan Harband | https://github.com/ljharb/has-symbols#readme |
| has-tostringtag | 1.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/has-tostringtag#readme |
| hashery | 1.5.1 | MIT | Jared Wray | https://github.com/jaredwray/hashery#readme |
| hasown | 2.0.4 | MIT | Jordan Harband | https://github.com/inspect-js/hasOwn#readme |
| hermes-estree | 0.25.1 | MIT | – | https://github.com/facebook/hermes#readme |
| hermes-parser | 0.25.1 | MIT | – | https://github.com/facebook/hermes#readme |
| hookified | 1.15.1, 2.2.0 | MIT | Jared Wray | https://github.com/jaredwray/hookified#readme |
| html-encoding-sniffer | 7.0.0 | MIT | Domenic Denicola | https://github.com/jsdom/html-encoding-sniffer#readme |
| ignore | 5.3.2, 7.0.17 | MIT | kael | https://github.com/kaelzhang/node-ignore#readme |
| imurmurhash | 0.1.4 | MIT | Jens Taylor | https://github.com/jensyt/imurmurhash-js |
| internal-slot | 1.1.0 | MIT | Jordan Harband | https://github.com/ljharb/internal-slot#readme |
| internmap | 2.0.3 | ISC | Mike Bostock | https://github.com/mbostock/internmap/ |
| is-alphabetical | 2.0.1 | MIT | Titus Wormer | https://github.com/wooorm/is-alphabetical#readme |
| is-alphanumerical | 2.0.1 | MIT | Titus Wormer | https://github.com/wooorm/is-alphanumerical#readme |
| is-array-buffer | 3.0.5 | MIT | Jordan Harband | https://github.com/inspect-js/is-array-buffer#readme |
| is-async-function | 2.1.1 | MIT | Jordan Harband | https://github.com/inspect-js/is-async-function#readme |
| is-bigint | 1.1.0 | MIT | Jordan Harband | https://github.com/inspect-js/is-bigint#readme |
| is-boolean-object | 1.2.2 | MIT | Jordan Harband | https://github.com/inspect-js/is-boolean-object#readme |
| is-callable | 1.2.7 | MIT | Jordan Harband | https://github.com/inspect-js/is-callable#readme |
| is-core-module | 2.18.0 | MIT | Jordan Harband | https://github.com/inspect-js/is-core-module |
| is-data-view | 1.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/is-data-view#readme |
| is-date-object | 1.1.0 | MIT | Jordan Harband | https://github.com/inspect-js/is-date-object#readme |
| is-decimal | 2.0.1 | MIT | Titus Wormer | https://github.com/wooorm/is-decimal#readme |
| is-document.all | 1.0.0 | MIT | Jordan Harband | https://github.com/inspect-js/is-document.all#readme |
| is-extglob | 2.1.1 | MIT | Jon Schlinkert | https://github.com/jonschlinkert/is-extglob |
| is-finalizationregistry | 1.1.1 | MIT | Jordan Harband | https://github.com/inspect-js/is-finalizationregistry#readme |
| is-generator-function | 1.1.2 | MIT | Jordan Harband | https://github.com/inspect-js/is-generator-function#readme |
| is-glob | 4.0.3 | MIT | Jon Schlinkert | https://github.com/micromatch/is-glob |
| is-map | 2.0.3 | MIT | Jordan Harband | https://github.com/inspect-js/is-map#readme |
| is-module | 1.0.0 | MIT | Jonathan Ong | https://github.com/component/is-module#readme |
| is-negative-zero | 2.0.3 | MIT | Jordan Harband | https://github.com/inspect-js/is-negative-zero |
| is-number-object | 1.1.1 | MIT | Jordan Harband | https://github.com/inspect-js/is-number-object#readme |
| is-obj | 1.0.1 | MIT | Sindre Sorhus | https://github.com/sindresorhus/is-obj#readme |
| is-potential-custom-element-name | 1.0.1 | MIT | Mathias Bynens | https://github.com/mathiasbynens/is-potential-custom-element-name |
| is-regex | 1.2.1 | MIT | Jordan Harband | https://github.com/inspect-js/is-regex |
| is-regexp | 1.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/is-regexp#readme |
| is-set | 2.0.3 | MIT | Jordan Harband | https://github.com/inspect-js/is-set#readme |
| is-shared-array-buffer | 1.0.4 | MIT | Jordan Harband | https://github.com/inspect-js/is-shared-array-buffer#readme |
| is-stream | 2.0.1 | MIT | Sindre Sorhus | https://github.com/sindresorhus/is-stream#readme |
| is-string | 1.1.1 | MIT | Jordan Harband | https://github.com/inspect-js/is-string#readme |
| is-symbol | 1.1.1 | MIT | Jordan Harband | https://github.com/inspect-js/is-symbol#readme |
| is-typed-array | 1.1.15 | MIT | Jordan Harband | https://github.com/inspect-js/is-typed-array#readme |
| is-weakmap | 2.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/is-weakmap#readme |
| is-weakref | 1.1.1 | MIT | Jordan Harband | https://github.com/inspect-js/is-weakref#readme |
| is-weakset | 2.0.4 | MIT | Jordan Harband | https://github.com/inspect-js/is-weakset#readme |
| isarray | 2.0.5 | MIT | Julian Gruber | https://github.com/juliangruber/isarray |
| isexe | 2.0.0 | ISC | Isaac Z. Schlueter | https://github.com/isaacs/isexe#readme |
| jackspeak | 4.2.3 | BlueOak-1.0.0 | Isaac Z. Schlueter | https://github.com/isaacs/jackspeak#readme |
| jake | 10.9.4 | Apache-2.0 | Matthew Eernisse | https://github.com/jakejs/jake#readme |
| js-tokens | 10.0.2, 4.0.0 | MIT | Simon Lydell | https://github.com/lydell/js-tokens#readme |
| jsdom | 31.0.1 | MIT | – | https://github.com/jsdom/jsdom#readme |
| jsesc | 3.1.0 | MIT | Mathias Bynens | https://mths.be/jsesc |
| json-stable-stringify-without-jsonify | 1.0.1 | MIT | James Halliday | https://github.com/samn/json-stable-stringify |
| json5 | 2.2.3 | MIT | Aseem Kishore | http://json5.org/ |
| jsonfile | 6.2.1 | MIT | JP Richardson | https://github.com/jprichardson/node-jsonfile#readme |
| jsonpointer | 5.0.1 | MIT | Jan Lehnardt | https://github.com/janl/node-jsonpointer#readme |
| keyv | 5.6.0 | MIT | Jared Wray | https://github.com/jaredwray/keyv |
| leven | 3.1.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/leven#readme |
| levn | 0.4.1 | MIT | George Zahariev | https://github.com/gkz/levn |
| lightningcss | 1.33.0 | MPL-2.0 | – | https://github.com/parcel-bundler/lightningcss#readme |
| lightningcss-linux-x64-gnu | 1.33.0 | MPL-2.0 | – | https://github.com/parcel-bundler/lightningcss#readme |
| lodash.debounce | 4.0.8 | MIT | John-David Dalton | https://lodash.com/ |
| lru-cache | 5.1.1 | ISC | Isaac Z. Schlueter | https://github.com/isaacs/node-lru-cache#readme |
| lz-string | 1.5.0 | MIT | pieroxy | http://pieroxy.net/blog/pages/lz-string/index.html |
| magic-string | 0.30.21, 1.4.5 | MIT | Rich Harris | https://github.com/Rich-Harris/magic-string#readme |
| magicast | 0.5.5 | MIT | – | https://github.com/unjs/magicast#readme |
| math-intrinsics | 1.1.0 | MIT | Jordan Harband | https://github.com/es-shims/math-intrinsics#readme |
| mdn-data | 2.0.28, 2.27.1 | CC0-1.0 | Mozilla Developer Network | https://developer.mozilla.org |
| minimatch | 5.1.9 | ISC | Isaac Z. Schlueter | https://github.com/isaacs/minimatch#readme |
| minipass | 7.1.3 | BlueOak-1.0.0 | Isaac Z. Schlueter | https://github.com/isaacs/minipass#readme |
| nanoid | 3.3.20 | MIT | Andrey Sitnik | https://github.com/ai/nanoid#readme |
| natural-compare | 1.4.0 | MIT | Lauri Rooden | https://github.com/litejs/natural-compare-lite#readme |
| node-releases | 2.0.66 | MIT | Sergey Rubanov | https://github.com/chicoxyzzy/node-releases#readme |
| nth-check | 2.1.1 | BSD-2-Clause | Felix Boehm | https://github.com/fb55/nth-check |
| object-inspect | 1.14.0 | MIT | James Halliday | https://github.com/inspect-js/object-inspect |
| object-keys | 1.1.1 | MIT | Jordan Harband | https://github.com/ljharb/object-keys#readme |
| object.assign | 4.1.7 | MIT | Jordan Harband | https://github.com/ljharb/object.assign#readme |
| obug | 3.0.0 | MIT | Kevin Deng | https://github.com/sxzz/obug#readme |
| optionator | 0.9.4 | MIT | George Zahariev | https://github.com/gkz/optionator |
| own-keys | 1.0.2 | MIT | Jordan Harband | https://github.com/ljharb/own-keys#readme |
| package-json-from-dist | 1.0.1 | BlueOak-1.0.0 | Isaac Z. Schlueter | https://github.com/isaacs/package-json-from-dist#readme |
| parse5 | 8.1.1 | MIT | Ivan Nikulin | https://parse5.js.org |
| parse5-parser-stream | 8.1.1 | MIT | Ivan Nikulin | https://parse5.js.org |
| path-key | 3.1.1 | MIT | Sindre Sorhus | https://github.com/sindresorhus/path-key#readme |
| path-parse | 1.0.7 | MIT | Javier Blanco | https://github.com/jbgutierrez/path-parse#readme |
| path-scurry | 2.0.2 | BlueOak-1.0.0 | Isaac Z. Schlueter | https://github.com/isaacs/path-scurry#readme |
| picocolors | 1.1.1 | ISC | Alexey Raspopov | https://github.com/alexeyraspopov/picocolors#readme |
| picomatch | 4.0.7 | MIT | Jon Schlinkert | https://github.com/micromatch/picomatch |
| playwright | 1.65.1 | Apache-2.0 | Microsoft Corporation | https://playwright.dev |
| playwright-core | 1.65.1 | Apache-2.0 | Microsoft Corporation | https://playwright.dev |
| possible-typed-array-names | 1.1.0 | MIT | Jordan Harband | https://github.com/ljharb/possible-typed-array-names#readme |
| postcss | 8.5.33 | MIT | Andrey Sitnik | https://postcss.org/ |
| prelude-ls | 1.2.1 | MIT | George Zahariev | http://preludels.com |
| prettier | 3.10.1 | MIT | James Long | https://prettier.io |
| pretty-bytes | 5.6.0, 6.1.1 | MIT | Sindre Sorhus | https://github.com/sindresorhus/pretty-bytes#readme |
| pretty-format | 27.5.1 | MIT | James Kyle | https://github.com/facebook/jest#readme |
| punycode | 2.3.1 | MIT | Mathias Bynens | https://mths.be/punycode |
| qified | 0.10.1 | MIT | Jared Wray | https://github.com/jaredwray/qified#readme |
| react-is | 17.0.2 | MIT | – | https://reactjs.org/ |
| reflect.getprototypeof | 1.0.10 | MIT | Jordan Harband | https://github.com/es-shims/Reflect.getPrototypeOf |
| regenerate | 1.5.0 | MIT | Mathias Bynens | https://mths.be/regenerate |
| regenerate-unicode-properties | 10.3.0 | MIT | Mathias Bynens | https://github.com/mathiasbynens/regenerate-unicode-properties |
| regexp.prototype.flags | 1.5.4 | MIT | Jordan Harband | https://github.com/es-shims/RegExp.prototype.flags#readme |
| regexpu-core | 6.5.4 | MIT | Mathias Bynens | https://mths.be/regexpu |
| regjsgen | 0.8.0 | MIT | Benjamin Tan | https://github.com/bnjmnt4n/regjsgen |
| regjsparser | 0.14.1 | BSD-2-Clause | 'Julian Viereck' | https://github.com/jviereck/regjsparser |
| resolve | 1.22.14 | MIT | James Halliday | https://github.com/browserify/resolve#readme |
| resolve-pkg-maps | 1.0.0 | MIT | Hiroki Osame | https://github.com/privatenumber/resolve-pkg-maps#readme |
| rolldown | 1.3.4 | MIT | – | https://rolldown.rs/ |
| rollup | 4.68.8 | MIT | Rich Harris | https://rollupjs.org/ |
| safe-array-concat | 1.1.4 | MIT | Jordan Harband | https://github.com/ljharb/safe-array-concat#readme |
| safe-push-apply | 1.0.0 | MIT | Jordan Harband | https://github.com/ljharb/safe-push-apply#readme |
| safe-regex-test | 1.1.0 | MIT | Jordan Harband | https://github.com/ljharb/safe-regex-test#readme |
| sax | 1.6.1 | BlueOak-1.0.0 | Isaac Z. Schlueter | https://github.com/isaacs/sax-js#readme |
| saxes | 6.0.0 | ISC | Louis-Dominique Dubeau | https://github.com/lddubeau/saxes#readme |
| serialize-javascript | 7.1.4 | BSD-3-Clause | Eric Ferraiuolo | https://github.com/yahoo/serialize-javascript |
| set-function-length | 1.2.2 | MIT | Jordan Harband | https://github.com/ljharb/set-function-length#readme |
| set-function-name | 2.0.2 | MIT | Jordan Harband | https://github.com/ljharb/set-function-name#readme |
| set-proto | 1.0.0 | MIT | Jordan Harband | https://github.com/ljharb/set-proto#readme |
| shebang-command | 2.0.0 | MIT | Kevin Mårtensson | https://github.com/kevva/shebang-command#readme |
| shebang-regex | 3.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/shebang-regex#readme |
| side-channel | 1.1.1 | MIT | Jordan Harband | https://github.com/ljharb/side-channel#readme |
| side-channel-list | 1.0.1 | MIT | Jordan Harband | https://github.com/ljharb/side-channel-list#readme |
| side-channel-map | 1.0.1 | MIT | Jordan Harband | https://github.com/ljharb/side-channel-map#readme |
| side-channel-weakmap | 1.0.2 | MIT | Jordan Harband | https://github.com/ljharb/side-channel-weakmap#readme |
| signal-exit | 4.1.0 | ISC | Ben Coe | https://github.com/tapjs/signal-exit#readme |
| smob | 1.6.2 | MIT | Peter Placzek | https://github.com/Tada5hi/smob#readme |
| source-map | 0.6.1, 0.8.0 | BSD-3-Clause | Nick Fitzgerald | https://github.com/mozilla/source-map |
| source-map-js | 1.2.4 | BSD-3-Clause | Valentin 7rulnik Semirulnik | https://github.com/7rulnik/source-map-js |
| source-map-support | 0.5.21 | MIT | – | https://github.com/evanw/node-source-map-support#readme |
| std-env | 4.3.0 | MIT | – | https://github.com/unjs/std-env#readme |
| stop-iteration-iterator | 1.1.0 | MIT | Jordan Harband | https://github.com/ljharb/stop-iteration-iterator#readme |
| string.prototype.matchall | 4.1.0 | MIT | Jordan Harband | https://github.com/es-shims/String.prototype.matchAll#readme |
| string.prototype.trim | 1.2.11 | MIT | Jordan Harband | https://github.com/es-shims/String.prototype.trim#readme |
| string.prototype.trimend | 1.0.10 | MIT | Jordan Harband | https://github.com/es-shims/String.prototype.trimEnd#readme |
| string.prototype.trimstart | 1.0.8 | MIT | Jordan Harband | https://github.com/es-shims/String.prototype.trimStart#readme |
| stringify-object | 3.3.0 | BSD-2-Clause | Sindre Sorhus | https://github.com/yeoman/stringify-object#readme |
| strip-comments | 2.0.1 | MIT | Jon Schlinkert | https://github.com/jonschlinkert/strip-comments |
| supports-preserve-symlinks-flag | 1.0.0 | MIT | Jordan Harband | https://github.com/inspect-js/node-supports-preserve-symlinks-flag#readme |
| svgo | 4.1.0 | MIT | Kir Belevich | https://svgo.dev |
| temp-dir | 2.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/temp-dir#readme |
| tempy | 0.6.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/tempy#readme |
| terser | 5.51.4 | BSD-2-Clause | Mihai Bazon | https://terser.org |
| tinybench | 6.2.5 | MIT | – | https://github.com/tinylibs/tinybench#readme |
| tinyexec | 1.4.0 | MIT | James Garbutt | https://github.com/tinylibs/tinyexec#readme |
| tinyglobby | 0.2.17 | MIT | Superchupu | https://superchupu.dev/tinyglobby |
| tinyrainbow | 3.2.0 | MIT | – | https://github.com/tinylibs/tinyrainbow#readme |
| tldts | 7.6.1 | MIT | Rémi Berson | https://github.com/remusao/tldts#readme |
| tldts-core | 7.6.1 | MIT | Rémi Berson | https://github.com/remusao/tldts#readme |
| tough-cookie | 6.1.0 | BSD-3-Clause | Jeremy Stashewsky | https://github.com/salesforce/tough-cookie |
| tr46 | 7.0.0 | MIT | Sebastian Mayr | https://github.com/jsdom/tr46#readme |
| ts-api-utils | 2.5.0 | MIT | JoshuaKGoldberg | https://github.com/JoshuaKGoldberg/ts-api-utils#readme |
| tsx | 4.23.15 | MIT | Hiroki Osame | https://tsx.hirok.io |
| type-check | 0.4.0 | MIT | George Zahariev | https://github.com/gkz/type-check |
| type-fest | 0.16.0 | (MIT OR CC0-1.0) | Sindre Sorhus | https://github.com/sindresorhus/type-fest#readme |
| typed-array-buffer | 1.0.3 | MIT | Jordan Harband | https://github.com/inspect-js/typed-array-buffer#readme |
| typed-array-byte-length | 1.0.3 | MIT | Jordan Harband | https://github.com/inspect-js/typed-array-byte-length#readme |
| typed-array-byte-offset | 1.0.5 | MIT | Jordan Harband | https://github.com/inspect-js/typed-array-byte-offset#readme |
| typed-array-length | 1.0.8 | MIT | Jordan Harband | https://github.com/inspect-js/typed-array-length#readme |
| typescript | 6.0.3 | Apache-2.0 | Microsoft Corp. | https://www.typescriptlang.org/ |
| typescript-eslint | 8.74.0 | MIT | – | https://typescript-eslint.io/packages/typescript-eslint |
| unbox-primitive | 1.1.0 | MIT | Jordan Harband | https://github.com/ljharb/unbox-primitive#readme |
| undici | 8.13.1 | MIT | – | https://undici.nodejs.org |
| undici-types | 8.9.0 | MIT | – | https://undici.nodejs.org |
| unicode-canonical-property-names-ecmascript | 2.0.1 | MIT | Mathias Bynens | https://github.com/mathiasbynens/unicode-canonical-property-names-ecmascript |
| unicode-match-property-ecmascript | 2.0.0 | MIT | Mathias Bynens | https://github.com/mathiasbynens/unicode-match-property-ecmascript |
| unicode-match-property-value-ecmascript | 2.2.1 | MIT | Mathias Bynens | https://github.com/mathiasbynens/unicode-match-property-value-ecmascript |
| unicode-property-aliases-ecmascript | 2.2.0 | MIT | Mathias Bynens | https://github.com/mathiasbynens/unicode-property-aliases-ecmascript |
| unique-string | 2.0.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/unique-string#readme |
| universalify | 2.0.1 | MIT | Ryan Zimmerman | https://github.com/RyanZim/universalify#readme |
| upath | 1.2.0 | MIT | Angelos Pikoulas | http://github.com/anodynos/upath/ |
| update-browserslist-db | 1.4.0 | MIT | Andrey Sitnik | https://github.com/browserslist/update-db#readme |
| uri-js | 4.4.1 | BSD-2-Clause | Gary Court | https://github.com/garycourt/uri-js |
| vite | 8.4.0 | MIT | Evan You | https://vite.dev |
| vite-plugin-pwa | 2.0.0 | MIT | antfu | https://github.com/vite-pwa/vite-plugin-pwa#readme |
| vitest | 5.1.2 | MIT | Anthony Fu | https://vitest.dev |
| w3c-xmlserializer | 6.0.0 | MIT | – | https://github.com/jsdom/w3c-xmlserializer#readme |
| webidl-conversions | 8.0.1 | BSD-2-Clause | Domenic Denicola | https://github.com/jsdom/webidl-conversions#readme |
| whatwg-mimetype | 5.0.0 | MIT | Domenic Denicola | https://github.com/jsdom/whatwg-mimetype#readme |
| whatwg-url | 17.3.0 | MIT | Sebastian Mayr | https://github.com/jsdom/whatwg-url#readme |
| which | 2.0.2 | ISC | Isaac Z. Schlueter | https://github.com/isaacs/node-which#readme |
| which-boxed-primitive | 1.1.1 | MIT | Jordan Harband | https://github.com/inspect-js/which-boxed-primitive#readme |
| which-builtin-type | 1.2.1 | MIT | Jordan Harband | https://github.com/inspect-js/which-builtin-type#readme |
| which-collection | 1.0.2 | MIT | Jordan Harband | https://github.com/inspect-js/which-collection#readme |
| which-typed-array | 1.1.24 | MIT | Jordan Harband | https://github.com/inspect-js/which-typed-array#readme |
| why-is-node-running | 3.2.1 | MIT | Mathias Buus | https://github.com/mafintosh/why-is-node-running |
| word-wrap | 1.2.5 | MIT | Jon Schlinkert | https://github.com/jonschlinkert/word-wrap |
| workbox-background-sync | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-broadcast-update | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-build | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-cacheable-response | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-expiration | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-google-analytics | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-navigation-preload | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-precaching | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-range-requests | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-recipes | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-routing | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-strategies | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-streams | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| workbox-sw | 7.4.1 | MIT | Google's Web DevRel Team and Google's Aurora Team | https://github.com/GoogleChrome/workbox |
| xml-name-validator | 5.0.0 | Apache-2.0 | Domenic Denicola | https://github.com/jsdom/xml-name-validator#readme |
| xmlchars | 2.2.0 | MIT | Louis-Dominique Dubeau | https://github.com/lddubeau/xmlchars#readme |
| yallist | 3.1.1 | ISC | Isaac Z. Schlueter | https://github.com/isaacs/yallist#readme |
| yocto-queue | 0.1.0 | MIT | Sindre Sorhus | https://github.com/sindresorhus/yocto-queue#readme |
| zod-validation-error | 4.0.2 | MIT | Dimitrios C. Michalakos | https://github.com/causaly/zod-validation-error#readme |
