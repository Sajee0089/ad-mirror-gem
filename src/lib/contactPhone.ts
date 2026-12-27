// wa.me needs international digits only. Never infer a number from the
// description, the publisher's profile or the site's support number.
export function internationalDigits(phone: string): string | null {
  const compact = phone.trim().replace(/[\s().-]/g, "");
  if (/^0?[1-9]\d{8}$/.test(compact)) return "94" + compact.slice(-9);

  const digits = compact.replace(/^(?:\+|00)/, "");
  if (digits.startsWith("94")) {
    // Some publishers include the local trunk prefix, e.g. +94 (0)77 ...
    return /^940?[1-9]\d{8}$/.test(digits) ? "94" + digits.slice(-9) : null;
  }
  // Other countries must include an explicit international prefix.
  return digits !== compact && /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
