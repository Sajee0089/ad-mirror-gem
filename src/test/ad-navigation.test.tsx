import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import Index from "@/pages/Index";
import AdPage from "@/pages/AdPage";

const ad = {
  id: "sample", title: "Sample listing", slug: "sample", description: "Room to rent",
  category: "Rooms", city: "Homagama", location: "Colombo", created_at: "2026-12-01",
};

vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/components/Sidebar", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } },
}));
vi.mock("@/lib/homeFeed", () => ({ initialCards: () => [ad], loadBatch: async () => [ad] }));
vi.mock("@/components/PublicResults", () => ({ usePublicResults: () => ({ isLoading: true }) }));

function renderRoutes(path = "/") {
  let navigate: ReturnType<typeof useNavigate>;
  function TestRoutes() {
    navigate = useNavigate();
    return (
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/ad/:slug" element={<AdPage />} />
      </Routes>
    );
  }
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[path]}><TestRoutes /></MemoryRouter>
    </HelmetProvider>
  );
  return (to: number | string) => act(async () => {
    if (typeof to === "number") navigate(to);
    else navigate(to);
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

it("opens even a repeat visit at the top while loading and restores the list on Back", async () => {
  vi.stubGlobal("scrollTo", ({ top }: ScrollToOptions) => vi.stubGlobal("scrollY", top ?? 0));
  const navigate = renderRoutes();

  for (const position of [1200, 1350]) {
    vi.stubGlobal("scrollY", position);
    fireEvent.click(screen.getByRole("link", { name: ad.title }));
    expect(await screen.findByText("Loading...")).toBeInTheDocument();
    expect(window.scrollY).toBe(0);
    vi.stubGlobal("scrollY", 600);
    await navigate(-1);
    expect(window.scrollY).toBe(position);
  }
});

it("resets on a change of ad but keeps the reader's place on the same ad", async () => {
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  const navigate = renderRoutes("/ad/sample");
  expect(scroll).toHaveBeenCalledTimes(1);
  await navigate("/ad/sample?source=list");
  expect(scroll).toHaveBeenCalledTimes(1);
  await navigate("/ad/another");
  expect(scroll).toHaveBeenCalledTimes(2);
  expect(scroll).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }));
});
