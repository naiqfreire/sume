import type { TransformFnParams } from 'class-transformer';

/**
 * Strips punctuation from a masked CPF/CNPJ. Non-string input is returned
 * untouched so `@IsString()` can reject it instead of silently coercing
 * arrays or numbers into a plausible-looking document.
 */
export const normalizeTaxId = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  return value.replace(/\D/g, '');
};
