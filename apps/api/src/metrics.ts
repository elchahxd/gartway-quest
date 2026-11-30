type Labels = Record<string, string>;

/** Zähler im Prometheus-Textformat. Keine Kennungen als Label, nur feste Werte. */
export class Counter {
  private readonly values = new Map<string, number>();
  constructor(
    readonly name: string,
    readonly help: string,
  ) {}

  inc(labels: Labels = {}, by = 1) {
    const key = JSON.stringify(Object.entries(labels).sort(([a], [b]) => a.localeCompare(b)));
    this.values.set(key, (this.values.get(key) ?? 0) + by);
  }

  render(): string {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} counter`];
    for (const [key, value] of this.values) {
      const entries = JSON.parse(key) as Array<[string, string]>;
      const labels = entries.map(([k, v]) => `${k}="${v.replace(/["\\\n]/g, '_')}"`).join(',');
      lines.push(`${this.name}${labels ? `{${labels}}` : ''} ${value}`);
    }
    return lines.join('\n');
  }
}

export class Metrics {
  readonly httpRequests = new Counter('gartway_http_requests_total', 'Beantwortete Anfragen');
  readonly groupEvents = new Counter('gartway_group_events_total', 'Empfangene Gruppenereignisse');

  render(): string {
    return `${[this.httpRequests, this.groupEvents].map((c) => c.render()).join('\n')}\n`;
  }
}
