import { expect, type Page } from '@playwright/test';

/** Darstellung der App: Thema, Kontrast und Schriftgröße */
export interface Look {
  name: string;
  theme: 'day' | 'evening';
  contrast: 'standard' | 'high';
  fontScalePercent: 100 | 200;
}

/** Die vier Themen bei normaler Schriftgröße */
export const THEMES: Look[] = [
  { name: 'Tag', theme: 'day', contrast: 'standard', fontScalePercent: 100 },
  { name: 'Abend', theme: 'evening', contrast: 'standard', fontScalePercent: 100 },
  { name: 'Tag, hoher Kontrast', theme: 'day', contrast: 'high', fontScalePercent: 100 },
  { name: 'Abend, hoher Kontrast', theme: 'evening', contrast: 'high', fontScalePercent: 100 },
];

/**
 * Legt die Darstellung für die nächsten Seitenaufrufe fest. Die App speichert
 * ihre Einstellungen beim Start, deshalb erst danach schreiben, sonst
 * überschreibt sie in WebKit den Wert des Tests.
 */
export async function useLook(page: Page, look: Look) {
  await page.waitForFunction(() => localStorage.getItem('gartway-quest.settings') !== null);
  await page.evaluate(
    (value) => localStorage.setItem('gartway-quest.settings', value),
    JSON.stringify({
      theme: look.theme,
      contrast: look.contrast,
      fontScalePercent: look.fontScalePercent,
    }),
  );
}

/** Prüft, dass die Seite in der gewünschten Darstellung steht */
export async function expectLook(page: Page, look: Look) {
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', look.theme);
  await expect(root).toHaveAttribute('data-contrast', look.contrast);
  await expect(root).toHaveAttribute(
    'style',
    new RegExp(`--font-scale: ${look.fontScalePercent / 100}(;|$)`),
  );
}
