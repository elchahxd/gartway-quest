import { mkdirSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { settle } from '../helpers/axe.ts';
import { presetSettings } from '../helpers/speech.ts';

/**
 * Leere, Lade- und Fehlerzustände für die Gestaltungsprüfung. Läuft nur mit
 * SCREENSHOT_STATES_DIR, damit `pnpm screenshots` für die Dokumentation keine
 * Fehlerzustände ablegt.
 */
const target = process.env.SCREENSHOT_STATES_DIR;
test.skip(!target, 'nur mit SCREENSHOT_STATES_DIR');
if (target) mkdirSync(target, { recursive: true });
test.use({ serviceWorkers: 'block' });

const SIZES = [
  { name: 'ipad-quer', width: 1180, height: 820 },
  { name: 'telefon', width: 390, height: 844 },
];

async function shoot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await settle(page).catch(() => undefined);
  await page.screenshot({ path: `${target}/zustand-${name}.png` });
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });
    test.beforeEach(async ({ page }) => presetSettings(page, { reduceMotion: true }));

    test('Ort laedt', async ({ page }) => {
      await page.route('**/pakete/**', () => undefined);
      await page.goto('/ort/bastei');
      await page.getByText('Der Ort wird geladen').waitFor();
      await shoot(page, `ort-laedt-${size.name}`);
    });
    test('Ort Fehler', async ({ page }) => {
      await page.route('**/pakete/**', (route) => route.abort());
      await page.goto('/ort/bastei');
      await page.getByText('ließ sich gerade nicht laden').waitFor();
      await shoot(page, `ort-fehler-${size.name}`);
    });
    test('Aufgabe Fehler', async ({ page }) => {
      await page.route('**/pakete/**', (route) => route.abort());
      await page.goto('/ort/bastei/bastei-puzzle');
      await page.getByRole('heading', { name: 'Die Aufgabe fehlt noch' }).waitFor();
      await shoot(page, `aufgabe-fehler-${size.name}`);
    });
    test('Lehrkraefte laedt', async ({ page }) => {
      await page.route('**/api/v1/teacher/**', () => undefined);
      await page.goto('/lehrkraefte');
      await page.getByText('wird geladen').first().waitFor();
      await shoot(page, `lehrkraefte-laedt-${size.name}`);
    });
    test('Lehrkraefte Fehler', async ({ page }) => {
      await page.route('**/api/v1/teacher/**', (route) =>
        route.fulfill({ status: 503, body: '{}', contentType: 'application/json' }),
      );
      await page.goto('/lehrkraefte');
      await page.getByRole('button', { name: /Noch einmal/ }).waitFor();
      await shoot(page, `lehrkraefte-fehler-${size.name}`);
    });
    test('Galerie Fehler', async ({ page }) => {
      await page.route('**/api/v1/contributions**', (route) => route.abort());
      await page.goto('/galerie');
      await page.getByText('Die Wand wartet auf Verbindung.').waitFor();
      await shoot(page, `galerie-fehler-${size.name}`);
    });
    test('Studio Fehler', async ({ page }) => {
      await page.route('**/pakete/**', (route) => route.abort());
      await page.goto('/ausprobieren/studio');
      await page.getByText('Das Studio ließ sich gerade nicht laden.').waitFor({ timeout: 30_000 });
      await shoot(page, `studio-fehler-${size.name}`);
    });
    test('Beitreten Fehler', async ({ page }) => {
      await page.goto('/beitreten');
      await page.getByRole('textbox', { name: 'Klassencode' }).fill('ZZZZZZ');
      await page.getByRole('button', { name: 'Code prüfen' }).click();
      await page.getByText('Diesen Klassencode gibt es nicht').waitFor();
      await shoot(page, `beitreten-fehler-${size.name}`);
    });
    test('Kiste leer', async ({ page }) => {
      await page.goto('/kiste');
      await page.locator('#inhalt h1').waitFor();
      await shoot(page, `kiste-leer-${size.name}`);
    });
    test('unbekannte Adresse', async ({ page }) => {
      await page.goto('/gibt-es-nicht');
      await page.locator('#inhalt h1').waitFor();
      await shoot(page, `unbekannt-${size.name}`);
    });
  });
}
