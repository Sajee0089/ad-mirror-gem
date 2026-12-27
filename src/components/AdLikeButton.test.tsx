import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AdCard from "./AdCard";
import AdLikeButton from "./AdLikeButton";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("counts one anonymous like across card and detail without opening the ad", async () => {
  const open = vi.fn();
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => 117 });
  vi.stubGlobal("fetch", request);
  const ad = {
    id: 1, dbId: "first", slug: "sample", title: "Sample", image: "/photo.jpg",
    description: "", likes: "116", views: "300", timeAgo: "1d ago", badge: null, cashback: false,
  };
  render(
    <MemoryRouter>
      <AdCard ad={ad} onClick={open} />
      <AdLikeButton adId="first" count={116} />
    </MemoryRouter>
  );
  const [card, detail] = screen.getAllByRole("button", { name: /Like this ad/ });
  expect(card.closest("a")).toBeNull();
  fireEvent.click(card);
  fireEvent.click(detail);
  expect(open).not.toHaveBeenCalled();
  await waitFor(() => expect(card).toHaveAttribute("aria-busy", "false"));
  expect(detail).toHaveTextContent("117");
  fireEvent.click(card);
  expect(request).toHaveBeenCalledTimes(1);
  const [url, options] = request.mock.calls[0];
  expect(url).toMatch(/rpc\/like_ad_once$/);
  expect(options.credentials).toBe("omit");
  expect(options.headers).not.toHaveProperty("Authorization");
  expect(JSON.parse(options.body)).toEqual({ _ad_id: "first", _receipt: expect.any(String) });
  expect(screen.getByRole("link", { name: "Sample" })).toHaveAttribute("href", "/ad/sample");
});

it("rolls back on failure and reuses the same receipt on retry", async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ ok: true, json: async () => 8 });
  vi.stubGlobal("fetch", request);
  render(<AdLikeButton adId="second" count={7} />);
  const button = screen.getByRole("button");
  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
  expect(button).toHaveTextContent("7");
  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute("aria-busy", "false"));
  expect(button).toHaveTextContent("8");
  expect(request.mock.calls[0][1].body).toEqual(request.mock.calls[1][1].body);
});
