import type { Completion, StoreEntry } from './store.ts';

/**
 * Hält fest, was gesichert werden soll, und sichert in der Reihenfolge des
 * Spiels. Scheitert das Sichern, bleibt alles im Speicher, die Oberfläche
 * nennt das Ungesicherte, und der nächste Versuch beginnt beim ältesten Eintrag.
 */
export class CompletionKeeper {
  private readonly entries: StoreEntry[] = [];

  constructor(private readonly write: (entry: StoreEntry) => Promise<void>) {}

  /** Nimmt einen Eintrag auf und versucht, alles Offene zu sichern. */
  record(entry: StoreEntry): Promise<boolean> {
    const empty = entry.events.length === 0 && !entry.completion && !entry.meta?.length;
    if (!empty) this.entries.push(entry);
    return this.flush();
  }

  /** Sichert alle offenen Einträge, gibt wahr zurück, wenn nichts mehr offen ist. */
  async flush(): Promise<boolean> {
    while (this.entries.length > 0) {
      try {
        await this.write(this.entries[0]!);
      } catch {
        return false;
      }
      this.entries.shift();
    }
    return true;
  }

  /** Abschlüsse, die noch nicht gesichert sind, für die Anzeige. */
  get unsaved(): Completion[] {
    return this.entries.flatMap((entry) => (entry.completion ? [entry.completion] : []));
  }

  get unsavedEvents(): number {
    return this.entries.reduce((sum, entry) => sum + entry.events.length, 0);
  }
}
