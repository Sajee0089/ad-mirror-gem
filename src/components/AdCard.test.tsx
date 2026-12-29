import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import AdCard, { type AdType } from "./AdCard";

const ad: AdType = {
  id: 1, dbId: "listing", slug: "room", title: "Room for rent", image: "/photo.jpg",
  description: "Close to the station.", likes: "134", views: "183000", timeAgo: "4d ago",
  city: "Homagama", location: "Colombo", badge: null, cashback: false,
};

it("keeps the two location labels separate from the stats and the three-line description", () => {
  render(<MemoryRouter><AdCard ad={ad} /></MemoryRouter>);
  const location = screen.getByTitle("Homagama, Colombo");
  const town = within(location).getByText("Homagama");
  expect(town.nextElementSibling).toHaveTextContent("Colombo");
  const stats = screen.getByText("4d ago").parentElement!;
  expect(within(stats).getByRole("button", { name: "Like this ad, 134 likes" })).toBeVisible();
  expect(within(stats).getByText("183k")).toBeVisible();
  expect(stats).not.toContainElement(location);
  expect(screen.getByText(ad.description)).toHaveClass("line-clamp-3");
});

it.each([["Colombo", "Colombo"], [undefined, "Online"]])(
  "shows one location for town %s and district %s",
  (city, location) => {
    render(<MemoryRouter><AdCard ad={{ ...ad, city, location }} /></MemoryRouter>);
    expect(screen.getByTitle(location)).toHaveTextContent(new RegExp(`^${location}$`));
  },
);
