import type { Page } from '@playwright/test';

/**
 * Text je Knoten mit `role` aus seinen Textteilen, so wie Chromium sie an
 * Screenreader gibt, aneinandergehängt. NVDA mit Chrome setzt Namen und Zeilen
 * aus diesen Teilen zusammen. Stoßen zwei Teile ohne Leerzeichen aneinander,
 * liest NVDA sie als ein Wort, ein Punkt dazwischen klingt als „Punkt“.
 * Nur in Chromium.
 */
export async function chromiumTextParts(page: Page, role: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const parts = (node: (typeof nodes)[number]): string[] =>
    node.role?.value === 'StaticText'
      ? [String(node.name?.value ?? '')]
      : (node.childIds ?? []).flatMap((id) => parts(byId.get(id)!));
  return nodes.filter((node) => node.role?.value === role).map((node) => parts(node).join(''));
}
