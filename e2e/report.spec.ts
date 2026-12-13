import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Gruppenbericht (F6), Formulierungsentwürfe (F7) und Löschen (F8).
 * Mit EVIDENCE_DIR landen Druckansicht und PDF zusätzlich dort.
 */

const evidence = process.env.EVIDENCE_DIR;

function keep(file: string) {
  if (!evidence) return;
  mkdirSync(evidence, { recursive: true });
  copyFileSync(file, join(evidence, basename(file)));
}

const TASK = 'Wie tief ist es bis zur Elbe?';
const OWN_TEXT = 'Die Gruppe hat Höhen an der Bastei mit bekannten Größen verglichen.';

async function openReport(page: Page) {
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Fischotter' }).click();
  const select = page.getByLabel(`Einordnung für ${TASK}`);
  await select.selectOption({ label: 'Anwenden' });
  await expect(select).toHaveValue('application');
  const cell = select.locator('xpath=ancestor::td[1]');
  await cell.getByRole('button', { name: /Einordnung speichern/ }).click();
  await expect(cell.getByRole('status')).toHaveText('Einordnung gespeichert.');
  await page.getByRole('link', { name: 'Gruppenbericht' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' })).toBeVisible();
}

test('Gruppenbericht mit Entwurf aus der gewählten Stufe, bearbeitbar vor dem Druck', async ({
  page,
  browserName,
}, testInfo) => {
  await openReport(page);
  const report = page.locator('article.report');
  await expect(report).toContainText('Klasse 6b (Beispiel)');
  await expect(report).toContainText('Was ist sächsisch?');
  await expect(report.locator('time')).toHaveText(/^\d{1,2}\. [A-Za-zä]+ \d{4}$/);
  await expect(report).toContainText('Demo von Gartway');
  await expect(report).toContainText('keine Noten');
  await expect(report).not.toContainText(/\bNote \d|\d+ ?%|Platz \d/);

  const task = page.locator('.report-task', { hasText: TASK });
  await expect(task).toContainText('Anwenden');
  const field = task.getByLabel('Formulierung für die Verbaleinschätzung');
  await expect(field).toHaveValue(
    /^Beim Lernziel „Höhen in der Landschaft mit bekannten Größen vergleichen und abschätzen“ hat die Gruppe .+ Das entspricht der Stufe „Anwenden“, die das Lernziel vorsieht\.$/,
  );
  await expect(task.locator('.report-draft__tag')).toHaveText('Entwurf');
  // Nur die eingeordnete Aufgabe hat einen Entwurf
  await expect(page.getByLabel('Formulierung für die Verbaleinschätzung')).toHaveCount(1);
  await checkAccessibility(page);

  await field.fill(OWN_TEXT);
  await expect(task.locator('.report-draft__tag')).toHaveText(
    'Entwurf, von der Lehrkraft bearbeitet',
  );

  // Die Schaltfläche öffnet den Druckdialog des Browsers
  await page.evaluate(() => {
    const target = window as unknown as { printed: number };
    target.printed = 0;
    window.print = () => {
      target.printed += 1;
    };
  });
  await page.getByRole('button', { name: 'Drucken oder als PDF speichern' }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  // Druckansicht: ohne Bedienelemente, der bearbeitete Text steht als Absatz da
  await page.emulateMedia({ media: 'print' });
  await expect(field).toBeHidden();
  await expect(task.locator('.report-draft__print')).toHaveText(OWN_TEXT);
  await expect(page.locator('.teacher-header')).toBeHidden();
  await expect(page.locator('.teacher-banner')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Drucken oder als PDF speichern' })).toBeHidden();
  const picture = testInfo.outputPath(`gruppenbericht-druck-${browserName}.png`);
  await page.screenshot({ path: picture, fullPage: true });
  keep(picture);

  if (browserName === 'chromium') {
    const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) ?? [];
    expect(pages.length).toBeGreaterThanOrEqual(2);
    const file = testInfo.outputPath('gruppenbericht.pdf');
    writeFileSync(file, pdf);
    keep(file);
  }

  await page.emulateMedia({ media: 'screen' });
  await task.getByRole('button', { name: /Entwurf wiederherstellen/ }).click();
  await expect(field).toHaveValue(/^Beim Lernziel „Höhen/);
  await expect(task.locator('.report-draft__tag')).toHaveText('Entwurf');
});

test('ohne Einordnung kein Entwurf, Beispielklasse ohne Löschen', async ({ page }) => {
  await page.goto('/lehrkraefte');
  await page.getByRole('link', { name: 'Klasse 6b (Beispiel)' }).click();
  await page.getByRole('link', { name: 'Wanderfalke' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Wanderfalke' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gruppe löschen' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Gruppenbericht' }).click();
  await expect(page.locator('.report')).toContainText('Noch keine Aufgabe ist eingeordnet');
  await expect(page.getByLabel('Formulierung für die Verbaleinschätzung')).toHaveCount(0);
  await expect(page.locator('.report-task').first()).toContainText('Noch nicht eingeordnet');
});

test('Gruppe mit Rückfrage löschen, danach Übersicht ohne die Gruppe, auch im zweiten Tab', async ({
  page,
}) => {
  await teacherWithCopy(page);
  const second = await page.context().newPage();
  await second.goto(page.url());
  const otherRow = second.locator('tr[data-group="Eisvogel"]');
  await expect(otherRow).toBeVisible();
  await expect(second.locator('.dashboard-status')).toContainText('Aktuell', { timeout: 15_000 });

  await page.getByRole('link', { name: 'Eisvogel' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Eisvogel' })).toBeVisible();
  const groupUrl = page.url();
  await page.getByRole('button', { name: 'Gruppe löschen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Gruppe Eisvogel löschen?' });
  await expect(dialog).toContainText('sofort und endgültig');
  await dialog.getByRole('button', { name: 'Behalten' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(groupUrl);

  await page.getByRole('button', { name: 'Gruppe löschen' }).click();
  await checkAccessibility(page);
  await dialog.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page).toHaveURL(/\/uebersicht$/);
  // Die Meldung bekommt den Fokus, der Screenreader liest sie dort
  const deleted = page.locator('.teacher-deleted');
  await expect(deleted).toBeFocused();
  await expect(deleted).toContainText('Gruppe Eisvogel ist gelöscht');
  await expect(page.locator('tr[data-group="Eisvogel"]')).toHaveCount(0);
  await expect(page.locator('.dashboard-place', { hasText: 'Bastei' })).not.toContainText(
    'Eisvogel',
  );

  // Der zweite Tab erfährt es über den Kanal, ohne Neuladen
  await expect(otherRow).toHaveCount(0, { timeout: 15_000 });

  await page.getByRole('link', { name: 'Gruppen', exact: true }).click();
  await expect(page.getByRole('rowheader', { name: /Luchs/ })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: /Eisvogel/ })).toHaveCount(0);
  await page.goto(groupUrl);
  await expect(
    page.getByRole('main').getByText('Das gibt es in eurem Bereich nicht.'),
  ).toBeVisible();
});
