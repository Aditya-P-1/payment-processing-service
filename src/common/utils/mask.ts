export type CardType = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unknown';

const SENSITIVE_FIELD_PATTERN =
  /password|cardNumber|pan|cvv|cvc|encryptedPan|passwordHash|token|authorization|encryptionKey/i;

export function maskPan(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, '');
  const lastFour = digits.slice(-4);
  return `**** **** **** ${lastFour}`;
}

export function detectCardType(cardNumber: string): CardType {
  const digits = cardNumber.replace(/\D/g, '');
  const firstTwo = Number(digits.slice(0, 2));
  const firstThree = Number(digits.slice(0, 3));
  const firstFour = Number(digits.slice(0, 4));
  const firstSix = Number(digits.slice(0, 6));
  if (/^4/.test(digits)) return 'visa';
  if (
    (firstTwo >= 51 && firstTwo <= 55) ||
    (firstFour >= 2221 && firstFour <= 2720)
  )
    return 'mastercard';
  if (digits.startsWith('34') || digits.startsWith('37')) return 'amex';
  if (
    digits.startsWith('6011') ||
    (firstSix >= 622126 && firstSix <= 622925) ||
    (firstThree >= 644 && firstThree <= 649) ||
    digits.startsWith('65')
  )
    return 'discover';
  return 'unknown';
}

export function sanitizeLogObject(
  obj: Record<string, unknown>,
): Record<string, unknown> {
  return sanitizeRecord(obj) as Record<string, unknown>;
}

function sanitizeRecord(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeRecord(item));
  if (!value || typeof value !== 'object') return value;
  return Object.entries(value as Record<string, unknown>).reduce<
    Record<string, unknown>
  >((acc, [key, entry]) => {
    acc[key] = SENSITIVE_FIELD_PATTERN.test(key)
      ? '[REDACTED]'
      : sanitizeRecord(entry);
    return acc;
  }, {});
}
