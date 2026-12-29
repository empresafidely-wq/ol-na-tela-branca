/** Normalize Brazilian customer phone numbers to E.164. */
export function normalizeCustomerPhone(value: string) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+")) {
    if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
    throw new Error("Digite o WhatsApp com DDD.");
  }

  // A 10 or 11 digit number is Brazilian national format. This order matters
  // for DDD 55: a local number beginning with 55 is not country-coded.
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    return `+${digits}`;
  }
  if ((digits.length === 14 || digits.length === 15) && digits.startsWith("0055")) {
    return `+${digits.slice(2)}`;
  }

  throw new Error("Digite o WhatsApp com DDD.");
}
