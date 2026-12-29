import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AdActions from "./AdActions";

const ad = {
  id: "sample-room", title: "Room for rent", contact_phone: "0771234567",
  price_lkr: 6000, favorite_count: 134,
};
const url = "https://www.ads-sl.com/ad/sample-room";
const props = { ad, url, saved: false, onSave: async () => {} };
const share = () => fireEvent.click(screen.getByRole("button", { name: "Share" }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows the current ad's price and routes both links to its own number", () => {
  const view = render(<AdActions {...props} />);
  expect(screen.getByText("Rs. 6,000.00")).toBeVisible();
  expect(screen.getByRole("button", { name: "Like this ad, 134 likes" })).toBeVisible();
  expect(screen.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+94771234567");
  expect(screen.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", "https://wa.me/94771234567");
  view.rerender(<AdActions {...props} ad={{ ...ad, price_lkr: 1250.5, contact_phone: "+94 71 765 4321" }} />);
  expect(screen.getByText("Rs. 1,250.50")).toBeVisible();
  expect(screen.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+94717654321");
  expect(screen.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", "https://wa.me/94717654321");
});

it("does not invent prices or call targets for legacy ads", () => {
  const view = render(<AdActions {...props} ad={{ ...ad, price_lkr: null, contact_phone: null }} />);
  expect(screen.getByText("Price not listed")).toBeVisible();
  expect(screen.queryAllByRole("link")).toHaveLength(0);
  view.rerender(<AdActions {...props} ad={{ ...ad, price_lkr: null }} />);
  expect(screen.getByText("Ask for price")).toBeVisible();
  expect(screen.getAllByRole("link")).toHaveLength(2);
  view.rerender(<AdActions {...props} ad={{ ...ad, contact_phone: "077" }} />);
  expect(screen.queryAllByRole("link")).toHaveLength(0);
});

it("prevents repeated saves while a request is pending and reflects the saved state", async () => {
  const onSave = vi.fn(async () => {});
  const view = render(<AdActions {...props} onSave={onSave} />);
  const button = screen.getByRole("button", { name: "Save ad" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(onSave).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(button).toBeEnabled());
  view.rerender(<AdActions {...props} saved />);
  expect(screen.getByRole("button", { name: "Remove from saved ads" })).toHaveAttribute("aria-pressed", "true");
});

it("shares the canonical link and respects cancellation", async () => {
  const native = vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError"));
  const writeText = vi.fn();
  vi.stubGlobal("navigator", { share: native, clipboard: { writeText } });
  render(<AdActions {...props} />);
  share();
  await waitFor(() => expect(native).toHaveBeenCalledWith({ title: ad.title, url }));
  expect(writeText).not.toHaveBeenCalled();
  expect(screen.queryByRole("textbox")).toBeNull();
});

it("copies the link on desktop and offers manual copying if clipboard access is blocked", async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Denied"));
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(<AdActions {...props} />);
  share();
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(url));
  expect(screen.queryByRole("textbox")).toBeNull();
  share();
  expect(await screen.findByRole("textbox", { name: "Copy this ad link" })).toHaveValue(url);
});
