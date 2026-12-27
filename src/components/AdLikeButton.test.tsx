import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AdCard from "./AdCard";
import AdLikeButton from "./AdLikeButton";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("likes, removes and re-likes across card and detail without opening the ad", async () => {
  const open = vi.fn();
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => 117 })
    .mockResolvedValueOnce({ ok: true, json: async () => 116 })
    .mockResolvedValueOnce({ ok: true, json: async () => 117 });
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
  expect(request).toHaveBeenCalledTimes(1);
  const [url, options] = request.mock.calls[0];
  expect(url).toMatch(/rpc\/like_ad_once$/);
  expect(options.credentials).toBe("omit");
  expect(options.headers).not.toHaveProperty("Authorization");
  expect(JSON.parse(options.body)).toEqual({ _ad_id: "first", _receipt: expect.any(String) });
  expect(detail).toHaveAccessibleName("Remove like, 117 likes");
  fireEvent.click(detail);
  fireEvent.click(card);
  await waitFor(() => expect(card).toHaveAttribute("aria-busy", "false"));
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1][0]).toMatch(/rpc\/unlike_ad_once$/);
  expect(request.mock.calls[1][1].body).toBe(options.body);
  expect(card).toHaveTextContent("116");
  expect(detail).toHaveAttribute("aria-pressed", "false");
  expect(localStorage.getItem("ads-sl:like:first")).toBeNull();
  fireEvent.click(card);
  await waitFor(() => expect(detail).toHaveAttribute("aria-busy", "false"));
  expect(detail).toHaveTextContent("117");
  expect(request.mock.calls[2][1].body).not.toBe(options.body);
  expect(open).not.toHaveBeenCalled();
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

it("restores a like after reload and allows retrying a failed removal down to zero", async () => {
  const receipt = "764b0a80-b60a-4c2a-ad41-b503be1791d9";
  localStorage.setItem("ads-sl:like:third", "liked:" + receipt);
  const request = vi.fn().mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ ok: true, json: async () => 0 });
  vi.stubGlobal("fetch", request);
  render(<AdLikeButton adId="third" count={1} />);
  const button = screen.getByRole("button", { name: /Remove like/ });
  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
  expect(button).toHaveTextContent("1");
  expect(localStorage.getItem("ads-sl:like:third")).toBe("liked:" + receipt);
  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute("aria-busy", "false"));
  expect(button).toHaveTextContent("0");
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({ _ad_id: "third", _receipt: receipt });
  expect(request.mock.calls[0][1].body).toBe(request.mock.calls[1][1].body);
});

it("does not remove an older like with no receipt", () => {
  localStorage.setItem("ads-sl:like:older", "117");
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  render(<AdLikeButton adId="older" count={120} />);
  fireEvent.click(screen.getByRole("button"));
  expect(request).not.toHaveBeenCalled();
  expect(screen.getByRole("button")).toHaveTextContent("120");
});
