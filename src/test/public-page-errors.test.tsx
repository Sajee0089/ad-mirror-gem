import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdPage from "@/pages/AdPage";
import BlogPost from "@/pages/BlogPost";
import Blogs from "@/pages/Blogs";

vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: async () => ({ data: { user: null } }) } },
}));
vi.mock("@/lib/publicSupabase", () => {
  const failed = async () => ({ data: null, error: { message: "Timeout" } });
  const builder = { select: () => builder, eq: () => builder, maybeSingle: failed, order: failed };
  return { publicSupabase: { from: () => builder } };
});

afterEach(cleanup);

describe("temporary catalog failures", () => {
  it.each([
    ["/ad/example", "/ad/:slug", AdPage],
    ["/blog/example", "/blog/:slug", BlogPost],
    ["/blog", "/blog", Blogs],
  ] as const)("offers a retry and avoids a false removal on %s", async (path, pattern, Page) => {
    render(<HelmetProvider><MemoryRouter initialEntries={[path]}>
      <Routes><Route path={pattern} element={<Page />} /></Routes>
    </MemoryRouter></HelmetProvider>);
    expect((await screen.findByRole("alert")).textContent).toContain("Try again");
    expect(screen.queryByText(/not found|no blog posts yet/i)).toBeNull();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content") || "").not.toContain("noindex");
  });
});
