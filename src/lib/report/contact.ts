// Where reports go (spec 0022). Both values are optional: an empty or invalid
// one hides its menu items, so nothing here throws (not `requireEnv`).

export type ReportContact = {
  whatsapp: string | null;
  email: string | null;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// International form without `+`, for example 60123456789.
const PHONE = /^\d{8,15}$/;

/** `null` when neither value is usable, which hides the Report button. */
export function reportContact(
  whatsapp: string | undefined,
  email: string | undefined,
): ReportContact | null {
  const digits = (whatsapp ?? "").replace(/[\s+\-()]/g, "");
  const address = (email ?? "").trim();
  const contact = {
    whatsapp: PHONE.test(digits) ? digits : null,
    email: EMAIL.test(address) ? address : null,
  };
  return contact.whatsapp === null && contact.email === null ? null : contact;
}

type ReportLinkInput = {
  contact: ReportContact;
  /** Already translated, with the page address inside. */
  message: string;
  subject: string;
};

/** The hrefs for the menu. A missing contact value gives a `null` link. */
export function reportLinks({ contact, message, subject }: ReportLinkInput) {
  const text = encodeURIComponent(message);
  return {
    whatsapp:
      contact.whatsapp === null
        ? null
        : `https://wa.me/${contact.whatsapp}?text=${text}`,
    // `@` stays readable; anything else that could start a query is encoded.
    email:
      contact.email === null
        ? null
        : `mailto:${encodeURIComponent(contact.email).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${text}`,
  };
}
