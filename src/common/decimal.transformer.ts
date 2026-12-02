import type { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL mengembalikan kolom decimal sebagai string.
 * Transformer ini membuat nilai decimal tetap berupa number di response JSON
 * tanpa kehilangan presisi penyimpanan di database.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | number | null) =>
    value === null || value === undefined ? value : Number(value),
};
