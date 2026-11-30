import { z } from 'zod';

// Zod prüft sonst beim Anlegen jedes Objektschemas mit `new Function`, ob es die Prüfung
// als erzeugten Code ausführen darf. Die Content-Security-Policy verbietet das, und der
// Browser meldet jeden Versuch als Verstoß. Dieses Modul muss vor jedem Schema laden.
z.config({ jitless: true });
