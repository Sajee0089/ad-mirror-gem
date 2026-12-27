import { describe, it, expect, afterEach } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { districts } from "@/data/districts";
import catalog from "@/data/cities.json";
import CitySelect from "@/components/CitySelect";
import { adLocation, citiesFor, matchesSearch } from "@/lib/cities";
import { listingMetadata, locationLabel } from "@/lib/listing";
import { generateSitemap } from "../../scripts/generate-sitemap.mjs";

afterEach(cleanup);
const ad = { title: "Example", description: "Sample", category: "Rooms", slug: "same-slug",
  status: "approved", location: "Colombo", city: "Malabe" };

describe("Cities within districts", () => {
  it("covers every district and offers no cities for online or unknown locations", () => {
    expect(Object.keys(catalog).sort()).toEqual([...districts].sort());
    for (const district of districts) {
      const options = citiesFor(district);
      expect(options).toContain(district);
      expect(options.length).toBeGreaterThan(1);
      expect(new Set(options).size).toBe(options.length);
    }
    expect(citiesFor("Colombo")).toEqual(expect.arrayContaining(["Kottawa", "Malabe", "Nugegoda"]));
    for (const name of ["Online", "All", "", "constructor"]) expect(citiesFor(name)).toEqual([]);
  });

  it("keeps district-only posts and prevents stale city selections", () => {
    const area = { district: "Colombo", city: "Malabe" };
    expect(adLocation("Rooms", area)).toEqual({ location: "Colombo", city: "Malabe" });
    expect(adLocation("Rooms", { ...area, district: "Gampaha" })).toEqual({ location: "Gampaha", city: null });
    expect(adLocation("Rooms", { ...area, city: "" }).city).toBeNull();
    expect(adLocation("Live Cam", area)).toEqual({ location: "Online", city: null });
    expect(adLocation("Rooms", { ...area, district: "All" })).toEqual({ location: "Online", city: null });
  });

  it("filters by exact district and city even if a town name occurs twice", () => {
    expect(matchesSearch(ad, "Colombo", "Malabe", "sample")).toBe(true);
    expect(matchesSearch(ad, "Colombo", "Malabe", "absent")).toBe(false);
    expect(matchesSearch(ad, "Colombo", "Kottawa", "")).toBe(false);
    expect(matchesSearch({ ...ad, city: "Kottawa" }, "Galle", "Kottawa", "")).toBe(false);
    expect(matchesSearch({ ...ad, city: undefined }, "Colombo", "", "")).toBe(true);
    expect(matchesSearch(ad, null, "", " Malambe ")).toBe(true);
  });

  it("offers an accessible reset without adding crawlable links", () => {
    let value = "";
    const view = render(<CitySelect district="Colombo" value="" onChange={v => { value = v; }} />);
    fireEvent.change(view.getByLabelText("Filter by city"), { target: { value: "Malabe" } });
    expect(value).toBe("Malabe");
    expect(view.getByRole("option", { name: "All cities" })).toHaveValue("");
    expect(view.queryByRole("link")).toBeNull();
  });

  it("keeps ad and directory paths stable and includes the city in the description", () => {
    expect(generateSitemap([ad], [])).toBe(generateSitemap([{ ...ad, city: null }], []));
    expect(locationLabel({ ...ad, city: "Colombo" })).toBe("Colombo");
    expect(listingMetadata(ad, "https://www.ads-sl.com/ad/same-slug").description).toContain("Malabe, Colombo");
  });
});
