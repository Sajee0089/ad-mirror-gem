import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { selectMatches } from "../../scripts/related-ads.mjs";
import { adParents } from "../lib/adDiscovery";
import AdDiscovery from "@/components/AdDiscovery";
import { readDiscovery } from "@/lib/discoverySeed";

const source = {
  slug: "sample", title: "Quiet room", location: "Colombo", city: "Nugegoda",
  status: "approved", category: "Rooms", price_lkr: 2000,
  contact_phone: "0771234567", user_id: "private-id",
};
const items = [
  source,
  { ...source, slug: "galle", location: "Galle", city: null },
  { ...source, slug: "kottawa", city: "Kottawa" },
  { ...source, slug: "nearby", title: "Near the park" },
  { ...source, slug: "nearby" },
  { ...source, slug: "../bad" },
  { ...source, slug: "different", category: "Spa" },
  { ...source, slug: "rejected", status: "rejected" },
  { ...source, slug: "scheduled", status: "scheduled" },
  { ...source, slug: "expired", status: "expired" },
];
const seed = selectMatches(source, items);
const path = "/district/colombo/nugegoda";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("prefers the town then district then category, removes unusable rows and caps suggestions", () => {
  expect(seed.matches.map(item => item.slug)).toEqual(["nearby","kottawa","galle"]);
  expect(seed.matches[0].price).toBe("LKR 2,000");
  expect(JSON.stringify(seed)).not.toMatch(/private-id|contact_phone|0771234567/);
  expect(seed.townPath).toBe(path);
  const many = Array.from({length: 16}, (_, i) => ({...source, slug: "slug-" + i}));
  expect(selectMatches(source, many).matches.map(r => r.slug)).toEqual(["slug-0","slug-1","slug-2","slug-3"]);
});

it("does not create empty, duplicate, or invented town routes", () => {
  expect(selectMatches(source, items.filter(item => item.category === "Rooms")).townPath).toBeNull();
  expect(selectMatches(source, [source]).matches).toEqual([]);
  expect(adParents(source, "/district/colombo/fake").flat()).not.toContain("/district/colombo/fake");
  const online = {...source, location: "Online", city: null};
  expect(adParents(online, path)).toEqual([["/rooms-ads", "Rooms across Sri Lanka"]]);
  expect(selectMatches(online,[...items,{...online, slug: "web"}]).matches[0].slug).toBe("web");
});

it("uses the initial page data once and drafts reports to support with only the canonical ad link", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const doc = document.createElement("div");
  doc.id = "root";
  const script = document.createElement("script");
  script.type = "application/json";
  script.id = "ad-discovery";
  script.textContent = JSON.stringify(seed);
  doc.appendChild(script);
  document.body.appendChild(doc);
  const data = readDiscovery();
  doc.remove();
  const client = new QueryClient();
  const tree = (ad: typeof source) => <QueryClientProvider client={client}>
    <MemoryRouter><AdDiscovery key={ad.slug} ad={ad} seed={data} /></MemoryRouter>
  </QueryClientProvider>;
  const view = render(tree(source));
  expect(screen.getByRole("link",{name:"Ads in Nugegoda"})).toHaveAttribute("href",path);
  expect(screen.getByRole("link",{name:/Near the park/})).toHaveAttribute("href","/ad/nearby");
  expect(fetch).not.toHaveBeenCalled();
  expect(view.container.querySelector('[data-nosnippet] [lang="si"]')).toHaveTextContent("OTP");
  fireEvent.click(screen.getByText("Report this ad"));
  const wa = new URL(screen.getByRole("link",{name:"Report via WhatsApp"}).getAttribute("href")!);
  const email = new URL(screen.getByRole("link",{name:"Report by email"}).getAttribute("href")!);
  expect(wa.origin + wa.pathname).toBe("https://wa.me/94789663179");
  expect(email.pathname).toBe("support@ads-sl.com");
  expect(email.searchParams.get("body")).toBe(wa.searchParams.get("text"));
  expect(wa.searchParams.get("text")).toContain("https://www.ads-sl.com/ad/sample");
  fetch.mockResolvedValue({ok:true,json:async()=>null});
  view.rerender(tree({...source,slug:"other"}));
  expect(screen.queryByText("Near the park")).toBeNull();
  expect(fetch).toHaveBeenCalledWith("/listing-feed?part=related&slug=other",expect.objectContaining({credentials:"omit"}));
});
