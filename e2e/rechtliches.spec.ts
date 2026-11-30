import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';

test('das Impressum nennt alle Angaben nach § 5 DDG', async ({ page }) => {
  await page.goto('/impressum');
  const sheet = page.getByRole('article');
  await expect(sheet).toContainText('Angaben nach § 5 Digitale-Dienste-Gesetz');
  for (const text of [
    'Gartway',
    'Inhaber Chahid El Aaouadi',
    'Launhardtstraße 11',
    '60314 Frankfurt am Main',
    'Umsatzsteuer-Identifikationsnummer nach § 27a UStG: DE466664967',
  ]) {
    await expect(sheet).toContainText(text);
  }
  await expect(sheet.getByRole('link', { name: 'kontakt@gartway.de' })).toHaveAttribute(
    'href',
    'mailto:kontakt@gartway.de',
  );
  await expect(sheet.getByRole('link', { name: '+49 176 40421193' })).toHaveAttribute(
    'href',
    'tel:+4917640421193',
  );
  await checkAccessibility(page);
});

test('die Datenschutzerklärung nennt Hosting, Cookie, Reset und Aufsichtsbehörde', async ({
  page,
  context,
}) => {
  const origin = new URL(test.info().project.use.baseURL!).origin;
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== origin) foreign.push(request.url());
  });
  await page.goto('/datenschutz');
  const sheet = page.getByRole('article');
  for (const text of [
    'Google Cloud EMEA Limited, Velasco, Clanwilliam Place, Dublin 2, Irland',
    'Der Server steht in Frankfurt am Main (Deutschland).',
    'in unserem Auftrag nach dem Cloud Data Processing Addendum (Art. 28 DSGVO)',
    'Eine Übermittlung an Google LLC in die USA ist nicht ausgeschlossen.',
    'EU-US Data Privacy Framework und Standardvertragsklauseln',
    'Der Webserver schreibt keine Zugriffsprotokolle.',
    'höchstens drei Protokolldateien zu 10 MB',
    '§ 25 Abs. 2 Nr. 2 TDDDG',
    'Jede Nacht gegen 03:30 Uhr setzt sich die Demo zurück.',
    'Hessische Beauftragte für Datenschutz und Informationsfreiheit (HBDI)',
  ]) {
    await expect(sheet).toContainText(text);
  }
  // Englische Namen sind als Englisch ausgezeichnet, für Vorlesen und Silbentrennung
  await expect(sheet.locator('span[lang="en"]')).toHaveText([
    'Cloud Data Processing Addendum',
    'EU-US Data Privacy Framework',
  ]);
  // Ohne Anmeldung setzt die Seite kein Cookie und lädt nichts von fremden Servern
  expect(await context.cookies()).toEqual([]);
  expect(foreign).toEqual([]);
  await checkAccessibility(page);
});
