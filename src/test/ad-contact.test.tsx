import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { internationalDigits } from "@/lib/contactPhone";
import AdContactButtons from "@/components/AdContactButtons";

afterEach(cleanup);

describe("Publisher contact links", () => {
  it.each([
    "0771234567", "077 1234567", "771234567", "+94771234567",
    "+94 77 123 4567", "94-77-123-4567", "0094771234567", "+94 (0)77 123 4567",
  ])("links %s to the same publisher", phone => {
    const view = render(<AdContactButtons phone={phone} />);
    expect(view.getByRole("link", {name: "WhatsApp"})).toHaveAttribute("href", "https://wa.me/94771234567");
    expect(view.getByRole("link", {name: phone})).toHaveAttribute("href", "tel:+94771234567");
  });

  it("preserves an explicit foreign country code", () => {
    expect(internationalDigits("+44 7700 900123")).toBe("447700900123");
  });

  it.each(["", "07712345", "+947712345", "94+94771234567", "0771234567 / 0772345678", "0771234567?text=bad"])(
    "does not link an invalid number %s or substitute another contact", phone => {
      expect(render(<AdContactButtons phone={phone} />).queryAllByRole("link")).toHaveLength(0);
    },
  );
});
