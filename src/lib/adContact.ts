export type ContactInput = { phone: string; whatsapp: string };
export const emptyContact: ContactInput = { phone: "", whatsapp: "" };

// Accept local Sri Lankan numbers and explicit international dialing prefixes.
// Only remove formatting. Joining two numbers or stripping extensions can misdirect a call.
export function internationalPhone(value?: string | null): string | null {
  const compact = value?.replace(/[\s().-]/g, "");
  if (!compact || !/^\+?\d+$/.test(compact)) return null;
  if (/^0?[1-9]\d{8}$/.test(compact)) return "+94" + compact.slice(-9);

  const digits = compact.replace(/^(?:\+|00)/, "");
  if (digits.startsWith("94")) {
    return /^940?[1-9]\d{8}$/.test(digits) ? "+94" + digits.slice(-9) : null;
  }
  return digits !== compact && /^[1-9]\d{7,14}$/.test(digits) ? "+" + digits : null;
}

type ContactResult = { contact_phone: string; contact_whatsapp: string | null } | { error: string };

export function contactForSubmit({ phone, whatsapp }: ContactInput, requirePhone = true): ContactResult {
  const callNumber = phone.trim();
  if ((requirePhone || callNumber) && !internationalPhone(callNumber)) {
    return { error: "Enter a valid call number, including the area code or +country code." };
  }
  const chatNumber = internationalPhone(whatsapp);
  if (whatsapp.trim() && !chatNumber) {
    return { error: "Enter a valid WhatsApp number or leave it blank to use the call number." };
  }
  return { contact_phone: callNumber, contact_whatsapp: chatNumber };
}
