/**
 * Misst die aktive Bearbeitungszeit je Station (E9). Gezählt wird nur, solange
 * eine Aufgabe der Station offen und die Seite sichtbar ist. Die Messung kennt
 * nur Stationen, keine Personen und keine einzelnen Eingaben.
 */
export class ActiveTime {
  private readonly totals = new Map<string, number>();
  private current: { key: string; since: number | undefined } | undefined;

  constructor(private readonly now: () => number = () => Date.now()) {}

  /** Übernimmt gespeicherte Sekunden, etwa nach einem Neustart der App. */
  restore(key: string, seconds: number) {
    this.totals.set(key, Math.max(this.totals.get(key) ?? 0, seconds * 1000));
  }

  enter(key: string, visible = true) {
    this.leave();
    this.current = { key, since: visible ? this.now() : undefined };
  }

  leave() {
    this.pause();
    this.current = undefined;
  }

  pause() {
    const current = this.current;
    if (!current || current.since === undefined) return;
    this.totals.set(current.key, (this.totals.get(current.key) ?? 0) + this.now() - current.since);
    current.since = undefined;
  }

  resume() {
    if (this.current && this.current.since === undefined) this.current.since = this.now();
  }

  seconds(key: string): number {
    let total = this.totals.get(key) ?? 0;
    if (this.current?.key === key && this.current.since !== undefined) {
      total += this.now() - this.current.since;
    }
    return Math.min(86_400, Math.round(total / 1000));
  }
}
