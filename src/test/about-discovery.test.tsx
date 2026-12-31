import { cleanup, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import About from "../pages/About";

const results = vi.hoisted(() => vi.fn());
vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/components/PublicResults", () => ({ usePublicResults: results }));

afterEach(() => cleanup());
function view() {
  return render(<MemoryRouter><HelmetProvider><About /></HelmetProvider></MemoryRouter>);
}

it("keeps About helpful if the optional inventory is unavailable", () => {
  results.mockReturnValue({ isError: true });
  const page = view();
  expect(screen.getByRole("link", { name: "සිංහල" })).toHaveAttribute("href", "/si");
  expect(screen.getByRole("link", { name: "தமிழ்" })).toHaveAttribute("href", "/ta");
  expect(page.container.querySelector('a[href^="/district/"]')).toBeNull();
  expect(screen.getByRole("link", { name: "Contact support" })).toBeVisible();
});

it("only promotes live destinations from the site directory", () => {
  results.mockReturnValue({ data: [
    { slug: "visible", status: "approved", location: "Colombo", category: "Spa" },
    { slug: "pending", status: "pending", location: "Kandy", category: "Rooms" },
    { slug: "../bad", status: "approved", location: "Jaffna", category: "Rooms" },
  ] });
  const page = view();
  expect(results).toHaveBeenCalledWith("browse", {});
  expect(page.container.querySelectorAll('a[href^="/district/"]')).toHaveLength(1);
  expect(page.container.querySelector('a[href="/district/colombo"]')).toBeTruthy();
  expect(page.container.querySelector('a[href="/spa-ads"]')).toBeTruthy();
  expect(page.container.querySelector('a[href="/rooms-ads"]')).toBeNull();
});
