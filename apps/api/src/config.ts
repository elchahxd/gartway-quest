import { z } from 'zod';

/** Konfiguration nur aus Umgebungsvariablen, beim Start geprüft. */
export const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3100),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CONTENT_DIR: z.string().min(1).optional(),
  /**
   * Demo-Anmeldung ohne Prüfung einer Person. Nur das Profil `demo` setzt sie
   * (compose.yaml). Leer gilt wie aus, weil Compose ohne Profil einen leeren Wert einsetzt.
   */
  DEMO_LOGIN: z
    .enum(['true', 'false', ''])
    .default('false')
    .transform((value) => value === 'true'),
  VISITOR_COPIES_PER_HOUR: z.coerce.number().int().min(1).max(1000).default(5),
  VISITOR_COPIES_MAX: z.coerce.number().int().min(1).max(100_000).default(500),
  /**
   * Zahl der Proxys vor der API, deren Angabe in X-Forwarded-For gilt. 1 ist Caddy.
   * Steht vor Caddy ein weiterer Proxy, 2. 0 nur, wenn die API direkt erreichbar ist.
   */
  PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  /** Letzter Tag des Schuljahres als MM-TT. Danach werden Gruppendaten dieses Schuljahres gelöscht. */
  SCHOOL_YEAR_END: z
    .string()
    .regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Format MM-TT, etwa 07-31')
    .default('07-31'),
});
export type Config = z.infer<typeof configSchema>;

export class ConfigError extends Error {}

/** Prüft die Umgebung. Fehlermeldungen nennen Variablen, nie deren Werte. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = configSchema.safeParse(env);
  if (result.success) return result.data;
  const lines = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  throw new ConfigError(`Die Konfiguration ist unvollständig oder ungültig:\n${lines.join('\n')}`);
}
