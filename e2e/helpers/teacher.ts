import { expect, type Page } from '@playwright/test';

/** Meldet die Lehrkraft mit einer eigenen Kopie an und öffnet die laufende Übersicht. Gibt den Klassencode zurück. */
export async function teacherWithCopy(page: Page) {
  await page.goto('/lehrkraefte');
  await page.getByRole('button', { name: 'Selbst ausprobieren' }).click();
  await expect(page.getByRole('heading', { name: 'Eure eigene Kopie' })).toBeVisible();
  const code = (await page.locator('.teacher-join__code').textContent())!.trim();
  await page.getByRole('link', { name: 'Übersicht' }).click();
  await expect(page.locator('.dashboard-status')).toContainText('Aktuell', { timeout: 15_000 });
  return code;
}
