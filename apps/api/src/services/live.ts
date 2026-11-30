import { EventEmitter } from 'node:events';

/**
 * Meldet geöffneten Übersichten, dass sich in einer Lerngruppe etwas geändert
 * hat. Gemeldet wird nur die Kennung der Lerngruppe, nie der Inhalt. Die
 * Übersicht lädt danach den Gesamtstand neu.
 */
export class LiveChanges {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  publish(classSessionId: string) {
    this.emitter.emit(classSessionId);
  }

  subscribe(classSessionId: string, listener: () => void): () => void {
    this.emitter.on(classSessionId, listener);
    return () => this.emitter.off(classSessionId, listener);
  }
}
