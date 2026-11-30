import { z } from 'zod';

export const errorResponse = z.object({
  error: z.string().describe('Maschinenlesbarer Fehlercode'),
  message: z.string().describe('Erklärung auf Deutsch'),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ErrorResponse = z.infer<typeof errorResponse>;
