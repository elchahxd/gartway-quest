import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';

test('die Karte zeigt Leitfrage, Hauptaktion und alle Orte @schnell', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Was ist sächsisch?');
  await expect(page.getByRole('link', { name: 'An der Bastei ausprobieren' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lehrkräfteansicht' })).toBeVisible();
  const places = page.getByRole('list', { name: 'Orte auf der Karte' });
  for (const name of ['Meißen', 'Bastei', 'Freiberg', 'Bautzen']) {
    await expect(places.getByRole('link', { name: new RegExp(name) })).toBeVisible();
  }
  await expect(page.getByText('Demo von Gartway mit Beispielinhalten')).toBeVisible();
  await checkAccessibility(page);
});

test('die Seite ist für Suchmaschinen gesperrt', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('die Einstellungen öffnen sich als Seitenleiste und ändern die Schriftgröße @schnell', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  const panel = page.getByRole('dialog', { name: 'Einstellungen' });
  await expect(panel).toBeVisible();
  await checkAccessibility(page);
  await panel.getByRole('spinbutton', { name: 'Schriftgröße in Prozent' }).fill('150');
  await expect(page.locator('html')).toHaveAttribute('style', /--font-scale: 1\.5/);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeFocused();
});

test('die Listenansicht zeigt dieselben Orte mit Zustand und führt zum Ort', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Orte als Liste' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\?ansicht=liste$/);
  const list = page.getByRole('region', { name: 'Orte der Quest' });
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await expect(list.getByRole('link', { name: /Bastei.*Sächsische Schweiz.*offen/ })).toBeVisible();
  await expect(
    list.getByRole('link', { name: /Albrechtsburg Meißen.*Finale, offen/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Orte auf der Karte' })).toBeFocused();
  await checkAccessibility(page);

  await page.reload();
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await list.getByRole('link', { name: /Freiberg/ }).click();
  await expect(page).toHaveURL(/\/ort\/freiberg$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Freiberg');
});

test('Über diese Demo, Impressum und Datenschutz sind eigene Seiten', async ({ page }) => {
  await page.goto('/');
  for (const [link, heading] of [
    ['Über diese Demo', 'Über diese Demo'],
    ['Impressum', 'Impressum'],
    ['Datenschutz', 'Datenschutz'],
  ] as const) {
    await page.goto('/');
    await page.getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText('Demo von Gartway mit Beispielinhalten').first()).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await checkAccessibility(page);
  }
  await expect(page.getByRole('link', { name: 'kontakt@gartway.de' }).first()).toHaveAttribute(
    'href',
    'mailto:kontakt@gartway.de',
  );
});
