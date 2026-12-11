import { describe, expect, it } from "vitest";
import { reportContact, reportLinks } from "./contact";

const EMAIL = "admin@example.com";

describe("reportContact", () => {
  it("strips spaces and punctuation from the number", () => {
    expect(reportContact("+60 12-345 (6789)", EMAIL)).toEqual({
      whatsapp: "60123456789",
      email: EMAIL,
    });
  });

  it.each([undefined, "", "abc", "123", "1234567890123456", "60123x56789"])(
    "drops the WhatsApp value %j and keeps the email",
    (value) => {
      expect(reportContact(value, EMAIL)).toEqual({
        whatsapp: null,
        email: EMAIL,
      });
    },
  );

  it.each([undefined, "", "admin", "admin@host", "a b@example.com"])(
    "drops the email value %j and keeps WhatsApp",
    (value) => {
      expect(reportContact("60123456789", value)).toEqual({
        whatsapp: "60123456789",
        email: null,
      });
    },
  );

  it("is null when neither value is usable", () => {
    expect(reportContact("123", "nope")).toBeNull();
    expect(reportContact(undefined, undefined)).toBeNull();
  });
});

describe("reportLinks", () => {
  const message = "Page: http://localhost:3000/zh/shelf?q=cat&p=2 找不到";
  const subject = "Game Shelf: issue report";

  it("encodes the whole message, including the page query", () => {
    const links = reportLinks({
      contact: { whatsapp: "60123456789", email: EMAIL },
      message,
      subject,
    });
    expect(links.whatsapp).toBe(
      `https://wa.me/60123456789?text=${encodeURIComponent(message)}`,
    );
    expect(links.email).toBe(
      `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`,
    );
    expect(new URL(links.whatsapp ?? "").searchParams.get("text")).toBe(
      message,
    );
    expect(new URL(links.email ?? "").searchParams.get("body")).toBe(message);
  });

  it("gives no link for a missing value", () => {
    expect(
      reportLinks({
        contact: { whatsapp: null, email: null },
        message,
        subject,
      }),
    ).toEqual({ whatsapp: null, email: null });
  });

  it("does not let the address add its own query", () => {
    const links = reportLinks({
      contact: { whatsapp: null, email: "a?cc=x@example.com" },
      message,
      subject,
    });
    expect(links.email).toContain("mailto:a%3Fcc%3Dx@example.com?subject=");
  });
});
