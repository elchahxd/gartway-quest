import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test, type Browser, type Page } from '@playwright/test';
import { checkAccessibility } from '../helpers/axe.ts';
import { prepareFinalState } from '../helpers/final-state.ts';

/**
 * Mit SCREENSHOT_DIR entsteht die volle Runde: jede Ansicht in drei Größen
 * und bei 200 Prozent Schrift. Ohne entstehen die Bilder der Dokumentation in
 * docs/bilder, eine Auswahl mit Alternativtexten (DOCS), dazu drei Bilder mit
 * doppelter Pixeldichte für den Druck in docs/bilder/konzept.
 */
const docsMode = !process.env.SCREENSHOT_DIR;
const target = process.env.SCREENSHOT_DIR ?? 'docs/bilder';
const selection = process.env.SCREENSHOT_VIEWS?.split(',').filter(Boolean);

interface Size {
  name: string;
  width: number;
  height: number;
}

const IPAD = { name: 'ipad-quer', width: 1180, height: 820 } as const;
const PHONE = { name: 'telefon', width: 390, height: 844 } as const;
const SIZES = [IPAD, PHONE, { name: 'rechner', width: 1440, height: 900 }] as const;

interface View {
  name: string;
  path: string;
  prepare?: (page: Page) => Promise<void>;
  fullPage?: boolean;
  /** Mit beigetretener Gruppe der Bildschirmfoto-Klasse */
  joined?: boolean;
  /** Zusätzliche Einstellungen der Ansicht, etwa hoher Kontrast */
  settings?: Record<string, unknown>;
  /** Eigene Größen statt der drei üblichen, etwa für Bildschirme im Raum */
  sizes?: ReadonlyArray<Size>;
}

const ROOM_SCREEN = { name: 'wand-1920', width: 1920, height: 1080 } as const;

const PICTURE_CLASS = 'SCHAUB';
/** Lerngruppe mit Werkstatt-Modus aus den Testdaten */
const WORKSHOP_CLASS = 'WERKST';
const joinedState = join(tmpdir(), 'gartway-quest-screenshots-gruppe.json');
let joinedReady: Promise<void> | undefined;

/**
 * Tritt einmal je Lauf einer freien Gruppe der Bildschirmfoto-Klasse bei,
 * spielt die Schätzfrage und merkt sich den Stand samt IndexedDB.
 */
function prepareJoined(browser: Browser, baseURL: string) {
  joinedReady ??= (async () => {
    const context = await browser.newContext({ baseURL, locale: 'de-DE' });
    const page = await context.newPage();
    const lookup = (await (await page.request.get(`/api/v1/classes/${PICTURE_CLASS}`)).json()) as {
      groups: Array<{ name: string; joined: boolean }>;
    };
    const free = lookup.groups.find((group) => !group.joined);
    if (!free) throw new Error('Keine freie Gruppe mehr, Testserver neu starten.');
    await page.goto(`/beitreten?code=${PICTURE_CLASS}`);
    await page.getByRole('button', { name: 'Code prüfen' }).click();
    await page.getByRole('radio', { name: free.name, exact: true }).check();
    await page.getByRole('button', { name: 'Weiter' }).click();
    await page.getByRole('radio', { name: 'Fischotter', exact: true }).check();
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await page.getByRole('heading', { name: `Ihr seid Gruppe ${free.name}` }).waitFor();
    await page.goto('/ort/bastei/bastei-schaetzfrage');
    await page.getByLabel('Eure Schätzung in Meter').fill('200');
    await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
    await page.getByRole('heading', { name: 'Gut geschätzt' }).waitFor();
    await page.goto('/ort/bastei');
    await page.locator('.sync-flag__button', { hasText: 'Abgeglichen' }).waitFor();
    await context.storageState({ path: joinedState, indexedDB: true });
    await context.close();
  })();
  return joinedReady;
}

const VIEWS: View[] = [
  { name: 'karte', path: '/' },
  { name: 'karte-liste', path: '/?ansicht=liste', fullPage: true },
  { name: 'spiel-schaetzfrage', path: '/ausprobieren/bastei' },
  {
    name: 'schnellweg-gewonnen',
    path: '/ausprobieren/bastei',
    prepare: async (page) => {
      await page.getByLabel('Eure Schätzung in Meter').fill('194');
      await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
      await page.getByRole('link', { name: 'Meinen Sandstein im Bild ansehen' }).waitFor();
    },
  },
  {
    name: 'schaetzfrage-fehlversuch',
    path: '/ausprobieren/bastei',
    prepare: async (page) => {
      await page.getByLabel('Eure Schätzung in Meter').fill('320');
      await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
      await page.getByRole('button', { name: 'Hinweis ansehen' }).click();
    },
  },
  {
    name: 'schaetzfrage-aufloesung',
    path: '/ausprobieren/bastei',
    prepare: async (page) => {
      await page.getByLabel('Eure Schätzung in Meter').fill('180');
      await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
    },
  },
  { name: 'spiel-puzzle', path: '/ort/bastei/bastei-puzzle' },
  {
    name: 'puzzle-fehlversuch',
    path: '/ort/bastei/bastei-puzzle',
    prepare: async (page) => {
      await page.getByRole('button', { name: /^Platz 3,/ }).click();
      await page.getByRole('button', { name: /^Platz 1,/ }).click();
      await page.getByRole('button', { name: 'Bild prüfen' }).click();
      await page.locator('.minigame__feedback').waitFor();
    },
  },
  {
    name: 'puzzle-aufloesung',
    path: '/ort/bastei/bastei-puzzle',
    prepare: async (page) => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await page.getByRole('button', { name: 'Bild prüfen' }).click();
        if (attempt < 2) await page.getByRole('button', { name: 'Weiter versuchen' }).click();
      }
      await page.getByRole('heading', { name: 'So gehört das Bild zusammen' }).waitFor();
    },
  },
  { name: 'spiel-zeitstrahl', path: '/ort/bastei/bastei-zeitstrahl' },
  {
    name: 'zeitstrahl-fehlversuch',
    path: '/ort/bastei/bastei-zeitstrahl',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Reihenfolge prüfen' }).click();
      await page.locator('.minigame__feedback').waitFor();
    },
  },
  { name: 'spiel-zuordnen', path: '/ort/bautzen/bautzen-zuordnen' },
  {
    name: 'zuordnen-paare',
    path: '/ort/bautzen/bautzen-zuordnen',
    prepare: async (page) => {
      const left = page.locator('.matching__column').first().locator('.matching__choice');
      const right = page.locator('.matching__column').nth(1).locator('.matching__choice');
      await left.nth(0).click();
      await right.nth(1).click();
      await left.nth(1).click();
    },
  },
  { name: 'spiel-dilemma', path: '/ort/bastei/bastei-dilemma' },
  {
    name: 'dilemma-abstimmung',
    path: '/ort/bastei/bastei-dilemma',
    prepare: async (page) => {
      const votes = page.getByRole('button', { name: /^Stimme dazu/ });
      await votes.nth(0).click();
      await votes.nth(1).click();
      await votes.nth(1).click();
      await page.getByRole('radio').nth(1).check();
    },
  },
  {
    name: 'dilemma-aufloesung',
    path: '/ort/bastei/bastei-dilemma',
    prepare: async (page) => {
      await page
        .getByRole('button', { name: /^Stimme dazu/ })
        .first()
        .click();
      await page.getByRole('radio').first().check();
      await page.getByRole('button', { name: /^Wir entscheiden uns für/ }).click();
      await page.getByRole('heading', { name: 'Was jede Wahl bewirkt' }).waitFor();
    },
  },
  {
    name: 'finale-geschafft',
    path: '/ort/meissen/meissen-zeitstrahl',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Reihenfolge prüfen' }).click();
      await page.getByRole('button', { name: 'Auflösung ansehen' }).click();
      await page.getByText('Die finale Quest ist geschafft.').waitFor();
      await page.getByText('Die finale Quest ist geschafft.').scrollIntoViewIfNeeded();
    },
  },
  { name: 'beitreten-code', path: `/beitreten?code=${PICTURE_CLASS}` },
  {
    name: 'beitreten-gruppe',
    path: `/beitreten?code=${PICTURE_CLASS}`,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Code prüfen' }).click();
      await page.getByRole('heading', { name: 'Welche Gruppe seid ihr?' }).waitFor();
    },
  },
  {
    name: 'beitreten-figur',
    path: `/beitreten?code=${PICTURE_CLASS}`,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Code prüfen' }).click();
      await page.getByRole('radio').first().check();
      await page.getByRole('button', { name: 'Weiter' }).click();
      await page.getByRole('radio', { name: 'Fischotter', exact: true }).check();
    },
  },
  { name: 'ort-bastei-ohne-klasse', path: '/ort/bastei', fullPage: true },
  { name: 'ort-freiberg', path: '/ort/freiberg' },
  {
    name: 'ort-bestaetigt',
    path: '/ort/freiberg',
    joined: true,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Ort simulieren' }).click();
      await page.getByRole('heading', { name: 'Station erreicht' }).scrollIntoViewIfNeeded();
    },
  },
  {
    name: 'lehrkraefte-qr-codes',
    path: '/lehrkraefte/qr-codes',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('img', { name: /Druckbogen mit 4 QR-Codes/ }).waitFor();
    },
  },
  { name: 'ort-bautzen', path: '/ort/bautzen' },
  { name: 'ort-meissen', path: '/ort/meissen' },
  { name: 'illustrationen', path: '/illustrationen', fullPage: true },
  { name: 'ort-bastei-gruppe', path: '/ort/bastei', fullPage: true, joined: true },
  {
    name: 'ort-bastei-offline-bereit',
    path: '/ort/bastei',
    joined: true,
    prepare: async (page) => {
      const travel = page.getByRole('button', { name: 'Für unterwegs laden' });
      await travel.or(page.getByText('Bereit für unterwegs')).first().waitFor();
      if (await travel.isVisible()) await travel.click();
      await page.getByText('Bereit für unterwegs').waitFor({ timeout: 20_000 });
      await page.getByText('Bereit für unterwegs').scrollIntoViewIfNeeded();
    },
  },
  {
    name: 'abgleich-offline',
    path: '/ort/bastei',
    joined: true,
    prepare: async (page) => {
      await page.getByRole('heading', { level: 1, name: 'Bastei' }).waitFor();
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      await page.evaluate(() => document.fonts.ready);
      await page.context().setOffline(true);
      await page.locator('.sync-flag__button', { hasText: 'Offline' }).click();
    },
  },
  { name: 'studio-vorbereitet', path: '/ausprobieren/studio' },
  {
    name: 'studio-kreis-nacht',
    path: '/ausprobieren/studio',
    prepare: async (page) => {
      await page.getByRole('radio', { name: 'Kreis' }).check();
      await page.getByRole('radio', { name: 'Erzgebirgsnacht' }).check();
    },
  },
  {
    name: 'studio-schichten-kobalt',
    path: '/ausprobieren/studio',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('radio', { name: 'Schichten' }).check();
      await page.getByRole('radio', { name: 'Kobalt' }).check();
    },
  },
  {
    name: 'studio-streuung-sandstein',
    path: '/ausprobieren/studio',
    prepare: async (page) => {
      await page.getByRole('radio', { name: 'Streuung' }).check();
      await page.getByRole('radio', { name: 'Sandstein' }).check();
      for (const name of ['Chronik', 'Wegweiser', 'Kletterseil', 'Turmfahne', 'Silberstufe']) {
        await page.getByRole('checkbox', { name }).uncheck();
      }
    },
  },
  { name: 'kiste-gruppe', path: '/kiste', joined: true, fullPage: true },
  { name: 'studio-gruppe-gesperrt', path: '/studio', joined: true },
  {
    name: 'studio-gruppe',
    path: '/studio',
    joined: true,
    fullPage: true,
    prepare: async (page) => {
      await prepareFinalState(page);
      await page.getByRole('button', { name: 'Bild einreichen' }).waitFor();
    },
  },
  {
    name: 'lehrkraefte',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('heading', { level: 1, name: 'Lerngruppen' }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-beispiel-freigabe',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('link', { name: 'Klasse 6b (Beispiel)' }).click();
      await page
        .getByRole('navigation', { name: 'Bereiche der Lerngruppe' })
        .getByRole('link', { name: 'Freigabe und Beitreten' })
        .click();
      await page.getByRole('heading', { level: 3, name: 'Questfreigabe' }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-kopie-freigabe',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await signInTeacher(page);
      await page
        .getByRole('img', { name: /QR-Code zum Beitreten/ })
        .locator('svg')
        .waitFor();
    },
  },
  {
    name: 'lehrkraefte-kopie-gruppen',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Gruppen', exact: true }).click();
      await page.getByRole('button', { name: 'Uhu anlegen' }).click();
      await page.getByRole('rowheader', { name: /Uhu/ }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-uebersicht',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('link', { name: 'Klasse 6b (Beispiel)' }).click();
      await page.locator('tr[data-group="Eisvogel"]').waitFor();
    },
  },
  {
    name: 'lehrkraefte-gruppe',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('link', { name: 'Klasse 6b (Beispiel)' }).click();
      await page.getByRole('link', { name: 'Fischotter' }).click();
      await page.getByRole('heading', { name: 'Kompetenzraster' }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-freier-name',
    path: '/lehrkraefte',
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Gruppen', exact: true }).click();
      await page.getByLabel('Oder ein eigener Name').fill('Sternschnuppe');
      await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
      await page.getByRole('dialog', { name: 'Frei gewählter Name' }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-kopie-beitraege',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Bildbeiträge' }).click();
      await page
        .getByRole('button', { name: /^Widerrufen/ })
        .first()
        .click();
      await page.getByText('Widerrufen', { exact: true }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-bericht',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Übersicht' }).click();
      await page.getByRole('link', { name: 'Fischotter' }).click();
      const select = page.getByLabel('Einordnung für Wie tief ist es bis zur Elbe?');
      await select.selectOption({ label: 'Anwenden' });
      await page
        .getByRole('button', {
          name: 'Einordnung speichern für Wie tief ist es bis zur Elbe?',
          exact: true,
        })
        .click();
      await page
        .getByLabel('Einordnung für Felsen mit Namen')
        .selectOption({ label: 'Einblick gewinnen' });
      await page
        .getByRole('button', { name: 'Einordnung speichern für Felsen mit Namen', exact: true })
        .click();
      await page
        .getByLabel('Einordnung für Die Brücke aus Stein')
        .selectOption({ label: 'Kennen' });
      await page
        .getByRole('button', { name: 'Einordnung speichern für Die Brücke aus Stein', exact: true })
        .click();
      await page.getByRole('link', { name: 'Gruppenbericht' }).click();
      await page.getByLabel('Formulierung für die Verbaleinschätzung').nth(2).waitFor();
    },
  },
  {
    name: 'lehrkraefte-gruppe-loeschen',
    path: '/lehrkraefte',
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Übersicht' }).click();
      await page.getByRole('link', { name: 'Eisvogel' }).click();
      await page.getByRole('button', { name: 'Gruppe löschen' }).click();
      await page.getByRole('dialog', { name: 'Gruppe Eisvogel löschen?' }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-quest-abschliessen',
    path: '/lehrkraefte',
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
      await page.getByRole('button', { name: 'Quest abschließen' }).click();
      await page.getByRole('dialog', { name: /Quest für .* abschließen\?/ }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-quest-abgeschlossen',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
      await page.getByRole('button', { name: 'Quest abschließen' }).click();
      await page.getByRole('button', { name: 'Jetzt abschließen' }).click();
      await page.locator('.teacher-retention', { hasText: 'Geräte senden nichts mehr' }).waitFor();
    },
  },
  {
    name: 'galerie',
    path: '/galerie',
    sizes: [ROOM_SCREEN, ...SIZES],
    prepare: async (page) => {
      await page.getByRole('list', { name: /Freigegebene Bilder/ }).waitFor();
      await waitForImages(page);
    },
  },
  {
    name: 'galerie-gewachsen',
    path: '/galerie?wand=bildschirmfoto-wand',
    sizes: [ROOM_SCREEN, ...SIZES],
    prepare: async (page) => {
      await page.getByRole('list', { name: 'Freigegebene Bilder, 12 Bilder' }).waitFor();
      await waitForImages(page);
    },
  },
  {
    name: 'galerie-leer',
    path: '/galerie?wand=noch-keine-bilder',
    sizes: [ROOM_SCREEN],
    prepare: async (page) => {
      await page.getByText('Noch hängt hier kein Bild.').waitFor();
    },
  },
  {
    name: 'einstellungen-kontrast',
    path: '/ort/bastei/bastei-schaetzfrage',
    settings: { contrast: 'high', fontScalePercent: 150 },
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Einstellungen' }).click();
      await page.getByRole('dialog', { name: 'Einstellungen' }).waitFor();
    },
  },
  {
    name: 'kontrast-200',
    path: '/ausprobieren/bastei',
    settings: { contrast: 'high', fontScalePercent: 200 },
  },
  {
    // Chromium ohne Fenster hat keine Stimmen, es gelten die Aufnahmen
    name: 'einstellungen-aufnahmen',
    path: '/ausprobieren/bastei',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Einstellungen' }).click();
      await page
        .getByRole('dialog', { name: 'Einstellungen' })
        .getByRole('switch', { name: 'Vorlesen' })
        .waitFor();
    },
  },
  {
    name: 'vorlesen-aufnahmen',
    path: '/ausprobieren/bastei',
    settings: { readAloud: true },
    prepare: async (page) => {
      // Die erste Aufnahme läuft und endet nicht, damit der Satz hervorgehoben bleibt
      await page.evaluate(() => {
        HTMLMediaElement.prototype.play = () => Promise.resolve();
      });
      await page.getByRole('button', { name: 'Vorlesen starten' }).click();
      await page.getByRole('button', { name: 'Pause' }).waitFor();
    },
  },
  { name: 'barrierefreiheit', path: '/barrierefreiheit', fullPage: true },
  { name: 'ueber', path: '/ueber', fullPage: true },
  { name: 'impressum', path: '/impressum' },
  { name: 'datenschutz', path: '/datenschutz', fullPage: true },
  {
    name: 'werkstatt-rueckmeldung',
    path: `/beitreten?code=${WORKSHOP_CLASS}`,
    fullPage: true,
    prepare: async (page) => {
      await joinFreeGroup(page, WORKSHOP_CLASS);
      await page.goto('/ort/bastei/bastei-schaetzfrage');
      await page.getByLabel('Eure Schätzung in Meter').fill('200');
      await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
      const panel = page.getByRole('region', { name: 'Werkstatt: Wie war dieses Spiel?' });
      await panel
        .getByRole('group', { name: 'Wie viel Spaß hat es gemacht?' })
        .getByRole('radio', { name: 'Viel' })
        .check();
      await panel.getByRole('checkbox', { name: 'Bild hilft' }).check();
    },
  },
  {
    name: 'lehrkraefte-werkstatt',
    path: '/lehrkraefte',
    fullPage: true,
    prepare: async (page) => {
      await signInTeacher(page);
      await page.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
      const code = (await page.locator('.teacher-join__code').textContent())!.trim();
      await page.getByRole('switch', { name: 'Werkstatt-Modus' }).click();
      await page.getByRole('button', { name: 'Freigabe speichern' }).click();
      await page.getByText('Gespeichert.').waitFor();
      await seedWorkshopFeedback(page, code);
      await page.goto('/lehrkraefte/werkstatt');
      const card = page.locator('.workshop-task', { hasText: 'Vom Meeresgrund zum Nationalpark' });
      await card.getByRole('radio', { name: 'Ändern' }).check();
      await card
        .getByLabel('Was ändert sich am Spiel?')
        .fill('Die erste Hilfe nennt die Jahreszahl der ältesten Karte.');
      await card.getByLabel('Geänderter Stand').fill('1.2.0');
      await card.getByRole('button', { name: 'Entscheidung speichern' }).click();
      await card.getByText('Entscheidung gespeichert.').waitFor();
    },
  },
  {
    name: 'lehrkraefte-werkstatt-beispiel',
    path: '/lehrkraefte/werkstatt',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('heading', { name: 'Versionsvergleich' }).waitFor();
    },
  },
  {
    name: 'lehrkraefte-werkstatt-bogen',
    path: '/lehrkraefte/werkstatt/bogen',
    fullPage: true,
    prepare: async (page) => {
      await page.getByRole('heading', { name: 'Bewertungsbogen Werkstatt' }).waitFor();
      // Für das Foto nur die Bastei, der Bogen aller Orte ist sehr lang
      for (const place of ['Bautzen', 'Freiberg', 'Albrechtsburg Meißen']) {
        await page.getByRole('checkbox', { name: new RegExp(`^${place}`) }).uncheck();
      }
    },
  },
];

/** Tritt im Browser einer freien Gruppe der Lerngruppe bei */
async function joinFreeGroup(page: Page, code: string) {
  const lookup = (await (await page.request.get(`/api/v1/classes/${code}`)).json()) as {
    groups: Array<{ name: string; joined: boolean }>;
  };
  const free = lookup.groups.find((group) => !group.joined);
  if (!free) throw new Error('Keine freie Gruppe mehr, Testserver neu starten.');
  await page.getByRole('button', { name: 'Code prüfen' }).click();
  await page.getByRole('radio', { name: free.name, exact: true }).check();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('radio', { name: 'Fischotter', exact: true }).check();
  await page.getByRole('button', { name: 'Beitreten' }).click();
  await page.getByRole('heading', { name: `Ihr seid Gruppe ${free.name}` }).waitFor();
}

/**
 * Testdaten für die Werkstatt-Auswertung: Rückmeldungen mehrerer Gruppen
 * über die Schnittstelle, wie sie Geräte im Werkstatt-Modus senden.
 */
async function seedWorkshopFeedback(page: Page, code: string) {
  const lookup = (await (await page.request.get(`/api/v1/classes/${code}`)).json()) as {
    groups: Array<{ id: string; joined: boolean }>;
  };
  const ratings: Array<[string, number, number, number, string[]]> = [
    ['bastei-schaetzfrage', 3, 2, 3, ['picture-helps']],
    ['bastei-schaetzfrage', 3, 2, 3, ['play-again']],
    ['bastei-schaetzfrage', 2, 1, 3, ['too-short']],
    ['bastei-schaetzfrage', 3, 2, 2, []],
    ['bastei-zeitstrahl', 2, 3, 2, ['task-unclear', 'needed-help']],
    ['bastei-zeitstrahl', 1, 3, 1, ['task-unclear']],
    ['bastei-zeitstrahl', 2, 2, 2, ['needed-help']],
    ['bastei-zeitstrahl', 3, 2, 3, ['play-again']],
    ['bastei-puzzle', 3, 2, 3, ['picture-helps']],
    ['bastei-puzzle', 2, 1, 3, ['too-short']],
    ['bastei-puzzle', 3, 2, 3, []],
  ];
  const groups = lookup.groups.filter((group) => !group.joined).slice(0, 4);
  const tokens: string[] = [];
  for (const group of groups) {
    const joined = (await (
      await page.request.post(`/api/v1/classes/${code}/groups/${group.id}/join`, {
        data: { figure: 'biber' },
      })
    ).json()) as { token: string };
    tokens.push(joined.token);
  }
  for (const [index, [taskId, fun, difficulty, understandable, tags]] of ratings.entries()) {
    const response = await page.request.post(
      `/api/v1/groups/${groups[index % groups.length]!.id}/workshop-feedback`,
      {
        headers: { authorization: `Bearer ${tokens[index % tokens.length]}` },
        data: {
          id: crypto.randomUUID(),
          questId: 'was-ist-saechsisch',
          taskId,
          contentVersion: '1.1.0',
          fun,
          difficulty,
          understandable,
          tags,
        },
      },
    );
    if (response.status() !== 201) throw new Error(`Rückmeldung abgelehnt: ${response.status()}`);
  }
}

async function signInTeacher(page: Page) {
  await page.getByRole('button', { name: 'Selbst ausprobieren' }).click({ timeout: 20_000 });
  await page.getByRole('heading', { name: 'Eure eigene Kopie' }).waitFor();
}

/** Wartet, bis alle Bilder der Ansicht geladen sind */
async function waitForImages(page: Page) {
  await page.waitForFunction(() =>
    [...document.images].every((image) => image.complete && image.naturalWidth > 0),
  );
}

async function presetSettings(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((data) => {
    localStorage.setItem('gartway-quest.settings', JSON.stringify(data));
  }, values);
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

/** Öffnet eine Seite für die Ansicht, mit beigetretener Gruppe und gewünschter Pixeldichte */
async function openPage(
  plain: Page,
  browser: Browser,
  baseURL: string,
  view: View,
  scale?: number,
): Promise<Page> {
  if (!view.joined && !scale) return plain;
  if (view.joined) await prepareJoined(browser, baseURL);
  const context = await browser.newContext({
    baseURL,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    deviceScaleFactor: scale ?? 1,
    storageState: view.joined ? joinedState : undefined,
  });
  return context.newPage();
}

async function capture(
  page: Page,
  view: View,
  size: Size,
  file: string,
  options: { fullPage: boolean; fontScalePercent?: number },
) {
  mkdirSync(join(file, '..'), { recursive: true });
  await page.setViewportSize({ width: size.width, height: size.height });
  await presetSettings(page, {
    reduceMotion: true,
    ...view.settings,
    ...(options.fontScalePercent ? { fontScalePercent: options.fontScalePercent } : {}),
  });
  await page.goto(view.path);
  await view.prepare?.(page);
  await settle(page);
  await page.screenshot({ path: file, fullPage: options.fullPage });
}

const byName = new Map(VIEWS.map((view) => [view.name, view]));

if (!docsMode) {
  for (const view of VIEWS.filter((v) => !selection || selection.includes(v.name))) {
    test.describe(view.name, () => {
      for (const size of view.sizes ?? SIZES) {
        test(`${view.name} ${size.name}`, async ({ page: plain, browser, baseURL }) => {
          const page = await openPage(plain, browser, baseURL!, view);
          await capture(page, view, size, join(target, `${view.name}-${size.name}.png`), {
            fullPage: view.fullPage ?? false,
          });
          await checkAccessibility(page);
        });
      }
      test(`${view.name} 200 Prozent Schrift`, async ({ page: plain, browser, baseURL }) => {
        const page = await openPage(plain, browser, baseURL!, view);
        await capture(page, view, IPAD, join(target, `${view.name}-schrift-200.png`), {
          fullPage: true,
          fontScalePercent: 200,
        });
      });
    });
  }
}

interface DocShot {
  /** Dateiname ohne Endung, relativ zu docs/bilder */
  file: string;
  view: string;
  alt: string;
  size?: Size;
  fullPage?: boolean;
  /** Doppelte Pixeldichte für den Druck */
  scale?: number;
}

/** Bilder der Dokumentation, je mit Alternativtext für docs/bilder/README.md */
const DOCS: DocShot[] = [
  {
    file: 'konzept/karte-schnellweg',
    view: 'karte',
    scale: 2,
    alt: 'Startbildschirm auf dem iPad quer. Links eine deckende Papierfläche mit der Leitfrage „Was ist sächsisch?“, der Hauptaktion „An der Bastei ausprobieren“ und der Lehrkräfteansicht, rechts Sachsen als Pop-up-Karte aus geschichtetem Papier mit der Elbe als hellem Band und den Orten Meißen, Freiberg, Bastei und Bautzen.',
  },
  {
    file: 'konzept/spielansicht-item',
    view: 'spiel-schaetzfrage',
    scale: 2,
    alt: 'Schätzfrage an der Bastei auf dem iPad quer. Oben die Basteibrücke als Papierszene, darunter links die Frage „Wie tief ist es bis zur Elbe?“ mit Regler und Zahlenfeld, rechts daneben auf einer gelben Karte das Item Sandstein, das die Gruppe gewinnen kann.',
  },
  {
    file: 'konzept/dashboard-herkunft',
    view: 'lehrkraefte-gruppe',
    scale: 2,
    fullPage: false,
    alt: 'Gruppenansicht der Beispielklasse im Lehrkräftebereich. Unter dem Hinweis, dass das Dashboard nicht bewertet, stehen Beobachtungen in drei Spalten. Teamleistung nennt begonnene und abgeschlossene Stationen „aus E1, E2“, Problemlösung die Versuche „aus E3“, Beteiligung die Eingaben je Position „aus E7“ und die gemeinsamen Entscheidungen.',
  },
  {
    file: 'karte',
    view: 'karte',
    alt: 'Startbildschirm mit Leitfrage, Hauptaktion „An der Bastei ausprobieren“ und der Sachsen-Karte aus Papier mit vier Orten.',
  },
  {
    file: 'karte-telefon',
    view: 'karte',
    size: PHONE,
    alt: 'Startbildschirm auf dem Smartphone. Oben die Karte mit den vier Orten, darunter auf einer Papierfläche Leitfrage, Text und Hauptaktion, alles ohne Scrollen sichtbar.',
  },
  {
    file: 'spiel-schaetzfrage',
    view: 'spiel-schaetzfrage',
    alt: 'Schätzfrage an der Bastei mit Regler und Zahlenfeld, daneben das erspielbare Item Sandstein.',
  },
  {
    file: 'spiel-schaetzfrage-telefon',
    view: 'spiel-schaetzfrage',
    size: PHONE,
    fullPage: true,
    alt: 'Schätzfrage auf dem Smartphone als ganze Seite. Unter einer flachen Szene der Bastei steht das Item Sandstein als gelbe Leiste, darunter Frage, Regler mit Zahlenfeld und Abgabe.',
  },
  {
    file: 'schnellweg-gewonnen',
    view: 'schnellweg-gewonnen',
    alt: 'Auflösung der Schätzfrage. Der Sandstein liegt in der Sammelkiste, darunter der Weg „Meinen Sandstein im Bild ansehen“.',
  },
  {
    file: 'spiel-puzzle',
    view: 'spiel-puzzle',
    alt: 'Puzzle an der Bastei. Sechs Teile eines Bilds der Basteibrücke, die sich durch Antippen oder Ziehen tauschen lassen, daneben das erspielbare Item Steinbogen.',
  },
  {
    file: 'spiel-zeitstrahl',
    view: 'spiel-zeitstrahl',
    alt: 'Zeitstrahl an der Bastei. Karten mit Ereignissen, die sich mit „nach oben“ und „nach unten“ in die richtige Reihenfolge bringen lassen, daneben das erspielbare Item Kiefernzweig.',
  },
  {
    file: 'spiel-zuordnen',
    view: 'spiel-zuordnen',
    alt: 'Zuordnen in Bautzen. Links deutsche, rechts obersorbische Begriffe, die paarweise verbunden werden, daneben das erspielbare Item Zweisprachiges Straßenschild.',
  },
  {
    file: 'spiel-dilemma',
    view: 'spiel-dilemma',
    alt: 'Dilemma an der Bastei. Ein neuer Wanderweg oder mehr Ruhe für die Wanderfalken, ohne richtige Antwort. Jedes Kind stimmt am Gerät ab, dann entscheidet die Gruppe gemeinsam. Daneben das erspielbare Item Fernglas.',
  },
  {
    file: 'kiste-gruppe',
    view: 'kiste-gruppe',
    fullPage: true,
    alt: 'Sammelkiste einer beigetretenen Gruppe als ganze Seite. Oben der Fortschritt, darunter die Gruppenfigur Fischotter mit freischaltbarer Ausrüstung, dann je Ort ein Fach mit gewonnenen und offenen Items.',
  },
  {
    file: 'studio-vorbereitet',
    view: 'studio-vorbereitet',
    alt: 'Collage-Studio im gekennzeichneten vorbereiteten Spielstand. Links die Vorschau des Bilds aus 16 Items als Mosaik in der Stimmung Elbmorgen, rechts die Wahl von Anordnung und Stimmung.',
  },
  {
    file: 'kontrast-200',
    view: 'kontrast-200',
    fullPage: true,
    alt: 'Schätzfrage an der Bastei mit den Einstellungen hoher Kontrast und 200 Prozent Schrift als ganze Seite. Kopfleiste, Szene, die Leiste mit dem Item Sandstein, Frage und Regler stehen untereinander, nichts ragt über den Rand.',
  },
  {
    file: 'lehrkraefte-uebersicht',
    view: 'lehrkraefte-uebersicht',
    alt: 'Laufende Übersicht der Beispielklasse als ganze Seite. Je Ort die Gruppen an ihrer Station und eine Liste aller Gruppen mit letzter Aktivität, dazu „Aktualisierung anhalten“.',
  },
  {
    file: 'lehrkraefte-gruppe',
    view: 'lehrkraefte-gruppe',
    fullPage: false,
    alt: 'Gruppenansicht mit Beobachtungen in drei Spalten, Teamleistung „aus E1, E2“, Problemlösung „aus E3“ und Beteiligung „aus E7“, jeder Satz mit seiner Herkunft aus den Ereignissen.',
  },
  {
    file: 'lehrkraefte-kompetenzraster',
    view: 'lehrkraefte-gruppe',
    alt: 'Gruppenansicht als ganze Seite. Unter den Beobachtungen zu Teamleistung, Problemlösung und Beteiligung stehen gestrichelt umrandet die Hinweise zum Kontext aus E9 und E10, darunter das Kompetenzraster in drei Spalten: Lernziel mit Stufe, Beobachtung mit Herkunft und die Einordnung, die nur die Lehrkraft wählt.',
  },
  {
    file: 'lehrkraefte-werkstatt',
    view: 'lehrkraefte-werkstatt',
    alt: 'Werkstatt-Auswertung einer eigenen Kopie als ganze Seite. Rückmeldungen je Aufgabe und Format, eine gespeicherte Entscheidung „Ändern“ mit neuem Stand und der Versionsvergleich als gekennzeichneter Musterablauf.',
  },
  {
    file: 'galerie',
    view: 'galerie',
    size: ROOM_SCREEN,
    alt: 'Galeriewand auf einem Bildschirm mit 1920 × 1080 Pixeln. Freigegebene Bilder der Gruppen als Mosaik aus Papierrahmen, ohne Namen.',
  },
];

if (docsMode) {
  test.describe('Dokumentation', () => {
    for (const shot of DOCS.filter((d) => !selection || selection.includes(d.view))) {
      test(shot.file, async ({ page: plain, browser, baseURL }) => {
        const view = byName.get(shot.view);
        if (!view) throw new Error(`Unbekannte Ansicht ${shot.view}`);
        const page = await openPage(plain, browser, baseURL!, view, shot.scale);
        await capture(page, view, shot.size ?? IPAD, join(target, `${shot.file}.png`), {
          fullPage: shot.fullPage ?? view.fullPage ?? false,
        });
        await checkAccessibility(page);
      });
    }

    test('Verzeichnis mit Alternativtexten', () => {
      const row = (shot: DocShot) => `| [\`${shot.file}.png\`](${shot.file}.png) | ${shot.alt} |`;
      const concept = DOCS.filter((shot) => shot.scale);
      const views = DOCS.filter((shot) => !shot.scale);
      const text = [
        '# Bilder',
        '',
        'Bildschirmfotos der Demo mit Beispielinhalten, erzeugt mit `pnpm screenshots` in Chromium. Ohne Angabe der Größe zeigen sie ein iPad quer mit 1180 × 820 CSS-Pixeln. Die Datei entsteht mit den Bildern aus `e2e/screenshots/views.spec.ts` und wird nicht von Hand bearbeitet.',
        '',
        '## Doppelte Pixeldichte',
        '',
        'Mit doppelter Pixeldichte, 2360 × 1640 Pixel.',
        '',
        '| Datei | Alternativtext |',
        '| ----- | -------------- |',
        ...concept.map(row),
        '',
        '## Ansichten',
        '',
        '| Datei | Alternativtext |',
        '| ----- | -------------- |',
        ...views.map(row),
        '',
        '## Rundgang',
        '',
        '| Datei | Beschreibung |',
        '| ----- | ------------ |',
        '| [`rundgang.webm`](rundgang.webm) | Video ohne Ton, rund 50 Sekunden. Schnellweg an der Bastei bis zum Sandstein im Studio, Lehrkräfteansicht mit der Beispielklasse, Galeriewand. Neu aufnehmen mit `pnpm rundgang`. |',
        '',
      ].join('\n');
      writeFileSync(join(target, 'README.md'), text);
    });
  });
}
