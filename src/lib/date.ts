import { z } from 'zod';

export const MIN_VALID_YEAR = 1900;
export const MAX_VALID_YEAR = 2100;

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < MIN_VALID_YEAR || y > MAX_VALID_YEAR) return false;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be a valid calendar date (dd/mm/yyyy).')
  .refine(
    isValidIsoDate,
    `Enter a valid date with year between ${MIN_VALID_YEAR} and ${MAX_VALID_YEAR}.`,
  );
