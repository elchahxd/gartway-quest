import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { allGames, prepareFinalState } from './helpers/final-state.ts';
import { untilPackageCached } from './helpers/offline.ts';
import { groupFor, joinGroup } from './helpers/server.ts';

const preview = (page: Page) => page.getByTestId('collage-preview').locator('svg');

async function placedItems(page: Page) {
  return preview(page).evaluate((svg) =>
    [...svg.querySelectorAll('[data-item]')].map((node) => node.getAttribute('data-item')).sort(),
  );
}

const ITEMS = [...new Set(allGames().map((game) => game.itemId))].sort();

test('vorbereiteter Spielstand: die Vorschau folgt jedem Regler und geht auch offline @schnell', async ({
  context,
  page,
}) => {
  const apiCalls: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/')) apiCalls.push(request.url());
  });
  await page.goto('/ausprobieren/studio');
  await expect(page.getByRole('heading', { level: 1, name: 'Euer Bild' })).toBeVisible();
  await expect(page.getByText('Vorbereiteter Spielstand', { exact: true })).toBeVisible();

  // Alle Items liegen im Bild, der Sandstein ist als gerade gewonnen gekennzeichnet.
  await expect(preview(page)).toHaveAttribute('data-arrangement', 'mosaic');
  await expect(preview(page)).toHaveAttribute('data-mood', 'elbmorgen');
  expect(await placedItems(page)).toEqual(ITEMS);
  await expect(page.locator('.studio-tray__item--new')).toContainText('Sandstein');
  await expect(page.locator('.studio-tray__item--new')).toContainText('Gerade gewonnen');
  await checkAccessibility(page);

  // Anordnung und Stimmung
  await page.getByRole('radio', { name: 'Kreis' }).check();
  await expect(preview(page)).toHaveAttribute('data-arrangement', 'circle');
  await page.getByRole('radio', { name: 'Kobalt' }).check();
  await expect(preview(page)).toHaveAttribute('data-mood', 'kobalt');
  expect(await preview(page).evaluate((svg) => svg.innerHTML)).toContain('stroke="#1d4aa8"');
  await expect(page.getByTestId('collage-preview')).toHaveAccessibleName(
    /Anordnung Kreis, Größe mittel, Stimmung Kobalt/,
  );

  // Items aus dem Bild nehmen und wieder hineinlegen
  await page.getByRole('checkbox', { name: 'Fernglas' }).uncheck();
  expect(await placedItems(page)).toEqual(ITEMS.filter((id) => id !== 'bastei-fernglas'));
  await expect(page.locator('.studio__caption')).toContainText(`${ITEMS.length - 1} Items`);
  await page.getByRole('checkbox', { name: 'Fernglas' }).check();
  expect(await placedItems(page)).toEqual(ITEMS);

  // Größe über die Tastatur, Streuung und neu mischen
  await page.getByRole('slider', { name: 'Größe der Items' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('collage-preview')).toHaveAccessibleName(/Größe groß/);
  await page.getByRole('radio', { name: 'Streuung' }).check();
  const before = await preview(page).evaluate((svg) => svg.outerHTML);
  await page.getByRole('button', { name: 'Neu mischen' }).click();
  await expect.poll(() => preview(page).evaluate((svg) => svg.outerHTML)).not.toBe(before);
  expect(await placedItems(page)).toEqual(ITEMS);

  // Ohne Netz: neu laden und weiter gestalten. Das Inhaltspaket liegt nach
  // dem ersten Besuch im Cache, sobald der Service Worker die Seite steuert.
  await untilPackageCached(page);
  await page.evaluate(() => document.fonts.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(preview(page)).toHaveAttribute('data-arrangement', 'mosaic');
  await page.getByRole('radio', { name: 'Erzgebirgsnacht' }).check();
  await expect(preview(page)).toHaveAttribute('data-mood', 'erzgebirgsnacht');
  expect(await placedItems(page)).toEqual(ITEMS);
  await context.setOffline(false);

  // Im vorbereiteten Spielstand gibt es nichts einzureichen und keine Anfrage an die Schnittstelle.
  await expect(page.getByRole('button', { name: 'Bild einreichen' })).toHaveCount(0);
  expect(apiCalls).toEqual([]);
});

function databaseUrl(): string {
  const state = JSON.parse(readFileSync(join(tmpdir(), 'gartway-quest-e2e-3100.json'), 'utf8'));
  return state.databaseUrl as string;
}

async function contributionsOf(groupName: string) {
  const client = new pg.Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    const { rows } = await client.query<{ item_ids: string[]; params: Record<string, unknown> }>(
      `select c.item_ids, c.params from image_contribution c
         join "group" g on g.id = c.group_id
         join class_session s on s.id = g.class_session_id
        where g.name = $1 and s.class_code = 'WEGTST'`,
      [groupName],
    );
    return rows;
  } finally {
    await client.end();
  }
}

test('erzwungene Farben: die gewählte Anordnung trägt einen Doppelrahmen in Highlight', async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/ausprobieren/studio');
  await expect(page.getByRole('heading', { level: 1, name: 'Euer Bild' })).toBeVisible();
  const emulated = await page.evaluate(() => matchMedia('(forced-colors: active)').matches);
  test.skip(!emulated, `${browserName} kann erzwungene Farben nicht nachbilden.`);
  await page.getByRole('radio', { name: 'Kreis' }).check();
  const frame = (name: string) =>
    page
      .locator('.studio-choice', { has: page.getByRole('radio', { name, exact: true }) })
      .evaluate((label) => {
        const probe = document.createElement('span');
        probe.style.color = 'Highlight';
        document.body.append(probe);
        const highlight = getComputedStyle(probe).color;
        probe.remove();
        const style = getComputedStyle(label);
        return {
          style: style.borderTopStyle,
          width: Number.parseFloat(style.borderTopWidth),
          highlight: style.borderTopColor === highlight,
        };
      });
  expect(await frame('Kreis')).toEqual({ style: 'double', width: 4, highlight: true });
  expect((await frame('Streuung')).style).not.toBe('double');
});

test('eine Gruppe gestaltet nach der finalen Quest ihr Bild und reicht es genau einmal ein', async ({
  context,
  page,
}, info) => {
  const group = groupFor(info, 3);
  await joinGroup(page, group);

  await page.goto('/studio');
  await expect(page.getByText(/Das Studio öffnet sich nach der letzten Aufgabe/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bild einreichen' })).toHaveCount(0);

  await prepareFinalState(page);
  await expect(
    page.getByRole('heading', { level: 1, name: `Euer Bild, Gruppe ${group}` }),
  ).toBeVisible();
  await page.getByRole('radio', { name: 'Schichten' }).check();
  await page.getByRole('radio', { name: 'Sandstein' }).check();
  await page.getByRole('checkbox', { name: 'Osterei' }).uncheck();
  await expect(preview(page)).toHaveAttribute('data-arrangement', 'layers');

  // Ohne Netz bleibt der Entwurf, Einreichen geht erst wieder mit Verbindung.
  // Nach dem Neuladen ohne Netz kommt das Inhaltspaket aus dem Cache.
  await untilPackageCached(page);
  await context.setOffline(true);
  await expect(page.getByRole('button', { name: 'Bild einreichen' })).toBeDisabled();
  await expect(page.getByText('Zum Einreichen braucht das Gerät Netz.')).toBeVisible();
  await page.reload();
  await expect(preview(page)).toHaveAttribute('data-arrangement', 'layers');
  await expect(preview(page)).toHaveAttribute('data-mood', 'sandstein');
  await context.setOffline(false);
  await expect(page.getByRole('button', { name: 'Bild einreichen' })).toBeEnabled({
    timeout: 20_000,
  });

  await page.getByRole('button', { name: 'Bild einreichen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bild einreichen?' });
  await expect(dialog).toBeVisible();
  await checkAccessibility(page);
  await dialog.getByRole('button', { name: 'Jetzt einreichen' }).click();
  await expect(page.getByRole('main').getByText('Euer Bild ist eingereicht.')).toBeVisible();
  await expect(page.locator('.studio-sent__item')).toHaveCount(1);
  await expect(page.locator('.studio-sent__item')).toContainText('Wartet auf die Freigabe');
  // Das eingereichte Bild heißt wie die Vorschau, mit Items und Gestaltung
  const described = await page.getByTestId('collage-preview').getAttribute('aria-label');
  expect(described).toMatch(/^Item-Collage mit .+ Anordnung .+, Größe .+, Stimmung .+\.$/);
  const sent = page.locator('.studio-sent__thumb');
  await expect(sent).toHaveAttribute('role', 'img');
  await expect(sent).toHaveAccessibleName(described!);
  await checkAccessibility(page);

  const stored = await contributionsOf(group);
  expect(stored).toHaveLength(1);
  expect(stored[0]!.item_ids).toEqual(ITEMS.filter((id) => id !== 'bautzen-osterei'));
  expect(stored[0]!.params).toMatchObject({ arrangement: 'layers', mood: 'sandstein', size: 3 });
});

test('Labormessung: Vorschau mit vierfach gedrosselter CPU', async ({
  page,
  browserName,
}, info) => {
  test.skip(browserName !== 'chromium', 'CPU-Drosselung gibt es nur über Chromium DevTools');
  await page.goto('/ausprobieren/studio');
  await expect(preview(page)).toHaveAttribute('data-arrangement', 'mosaic');
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  const steps: Array<[string, string, string]> = [
    ['Kreis', 'data-arrangement', 'circle'],
    ['Kobalt', 'data-mood', 'kobalt'],
    ['Schichten', 'data-arrangement', 'layers'],
    ['Erzgebirgsnacht', 'data-mood', 'erzgebirgsnacht'],
    ['Streuung', 'data-arrangement', 'scatter'],
    ['Sandstein', 'data-mood', 'sandstein'],
    ['Mosaik', 'data-arrangement', 'mosaic'],
    ['Elbmorgen', 'data-mood', 'elbmorgen'],
  ];
  const durations: number[] = [];
  for (const [name, attribute, value] of [...steps, ...steps]) {
    const radio = page.getByRole('radio', { name, exact: true });
    // Gemessen wird vom Klick bis zum fertig gezeichneten neuen Bild im nächsten Frame.
    const measured = page.evaluate(
      ([attr, expected]) =>
        new Promise<number>((resolve) => {
          const start = performance.now();
          const check = () => {
            const svg = document.querySelector('[data-testid="collage-preview"] svg');
            if (svg?.getAttribute(attr) === expected) {
              requestAnimationFrame(() => resolve(performance.now() - start));
            } else requestAnimationFrame(check);
          };
          requestAnimationFrame(check);
        }),
      [attribute, value] as const,
    );
    await radio.check();
    durations.push(await measured);
  }
  await session.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  durations.sort((a, b) => a - b);
  const median = durations[Math.floor(durations.length / 2)]!;
  const worst = durations.at(-1)!;
  info.annotations.push({
    type: 'Labormessung',
    description: `16 Wechsel, 16 Items, CPU gedrosselt 4-fach: Median ${median.toFixed(0)} ms, längster ${worst.toFixed(0)} ms`,
  });
  console.log(
    `Vorschau bei CPU 4-fach: Median ${median.toFixed(0)} ms, längster ${worst.toFixed(0)} ms`,
  );
  expect(median).toBeLessThan(600);
});
