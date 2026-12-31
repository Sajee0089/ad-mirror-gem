import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdPage from "@/pages/AdPage";
import AdActions from "./AdActions";

vi.mock("./Navbar", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async () => ({ error: null }),
    auth: { getSession: async () => ({ data: { session: null } }) },
  },
}));
vi.mock("./PublicResults", () => ({
  usePublicResults: () => ({ data: [{ ...ad, slug: "sample-room", category: "Rooms",
    description: "Close to the station", created_at: "2026-12-01", location: "Colombo" }] }),
}));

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

it("puts the same publisher links above and below the description, with one action bar", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Links unavailable")));
  render(<QueryClientProvider client={new QueryClient()}>
    <HelmetProvider><MemoryRouter><AdPage /></MemoryRouter></HelmetProvider>
  </QueryClientProvider>);
  const description = await screen.findByText("Close to the station");
  for (const [name, href] of [["Call", "tel:+94771234567"], ["WhatsApp", "https://wa.me/94771234567"]]) {
    const links = screen.getAllByRole("link", { name: new RegExp("^" + name) });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveClass("bg-background");
    }
    expect(links[0].compareDocumentPosition(description)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(links[1].compareDocumentPosition(description)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
  }
  expect(screen.getByRole("button", { name: "Share" })).toBeVisible();
  expect(screen.getByText("134 likes")).toBeVisible();
  expect(screen.getByText("Rs. 6,000.00")).toBeVisible();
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

it.each([0.01, 6000, 1250.5, 999999999.99])("shows the submitted price %s even without a phone", price => {
  render(<AdActions {...props} ad={{ ...ad, price_lkr: price, contact_phone: null }} />);
  const amount = price.toLocaleString("en-US", { minimumFractionDigits: 2 });
  expect(screen.getByText("Rs. " + amount)).toBeVisible();
  expect(screen.queryByText(/Ask for price/i)).toBeNull();
});

it("does not invent prices or call targets for legacy ads", () => {
  const view = render(<AdActions {...props} ad={{ ...ad, price_lkr: null, contact_phone: null }} />);
  expect(screen.queryByText(/price|Rs\./i)).toBeNull();
  expect(screen.queryAllByRole("link")).toHaveLength(0);
  view.rerender(<AdActions {...props} ad={{ ...ad, price_lkr: null }} />);
  expect(screen.queryByText(/price|Rs\./i)).toBeNull();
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
