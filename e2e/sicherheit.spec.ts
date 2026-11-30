import { expect, test, type Page } from '@playwright/test';
import { CONTENT_SECURITY_POLICY } from '../apps/web/security-headers.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Die Oberfläche läuft unter der Content-Security-Policy ohne Verstoß. Gemeldet wird
 * jedes Ereignis „securitypolicyviolation“ und jede Konsolenmeldung des Browsers zur
 * Richtlinie, über alle Seitenwechsel hinweg.
 */
async function watchPolicy(page: Page) {
  const violations: string[] = [];
  await page.exposeFunction('reportPolicyViolation', (text: string) => violations.push(text));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as { reportPolicyViolation: (t: string) => void })
        .reportPolicyViolation;
      report(`${event.violatedDirective} ${event.blockedURI} ${location.pathname}`);
    });
  });
  page.on('console', (message) => {
    const text = message.text();
    if (/Content[- ]Security[- ]Policy|Refused to/i.test(text)) violations.push(text);
  });
  return violations;
}

test('die Vorschau sendet die Sicherheitskopfzeilen', async ({ page }) => {
  const response = await page.goto('/');
  const headers = response!.headers();
  expect(headers['content-security-policy']).toBe(CONTENT_SECURITY_POLICY);
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['permissions-policy']).toContain('camera=(self)');
});

test('Karte, Spiel, Studio, Galerie und Infoseiten ohne Verstoß gegen die Richtlinie', async ({
  page,
}) => {
  const violations = await watchPolicy(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/ausprobieren/bastei');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/ausprobieren/studio');
  await expect(page.locator('.studio svg').first()).toBeVisible();
  await page.goto('/ort/bastei');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const path of ['/galerie', '/ueber', '/impressum', '/datenschutz', '/barrierefreiheit']) {
    await page.goto(path);
    await expect(page.locator('main, .wall').first()).toBeVisible();
  }
  await page.goto('/illustrationen');
  await expect(page.locator('main img:visible, main svg:visible').first()).toBeVisible();
  expect(violations).toEqual([]);
});

test('Lehrkräftebereich mit QR-Bogen und Werkstatt ohne Verstoß gegen die Richtlinie', async ({
  page,
}) => {
  const violations = await watchPolicy(page);
  await teacherWithCopy(page);
  const classPage = page.url().replace(/\/uebersicht$/, '');
  await page.goto(`${classPage}/freigabe`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/lehrkraefte/qr-codes');
  await expect(page.locator('.teacher-print__sheet svg').first()).toBeVisible();
  await page.goto('/lehrkraefte/werkstatt');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/lehrkraefte/werkstatt/bogen');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(violations).toEqual([]);
});
