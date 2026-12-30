import { z } from 'zod';

/** Text that may be left out. A box that was emptied again counts as left out. */
export const optionalText = z
  .string()
  .trim()
  .nullable()
  .optional()
  .default(null)
  .transform((text) => text || null);
