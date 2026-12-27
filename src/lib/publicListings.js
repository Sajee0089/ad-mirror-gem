// Both paths use the public key, fixed columns and approved rows only.
const fields = "id,title,description,price_lkr,image_url,additional_image_urls,badge,cashback,category,created_at,approved_at,view_count,favorite_count,contact_phone,location,city,verified_member,slug";
export const homePageSize = 15;

export async function readListings(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("Listings unavailable");
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Invalid listings response");
  return rows;
}

export function publicListings(origin, key, part, signal) {
  const url = new URL("/rest/v1/ads", origin);
  url.search = new URLSearchParams({
    select: fields, status: "eq.approved", order: "approved_at.desc.nullslast,id.asc",
    offset: part === "more" ? String(homePageSize) : "0",
    limit: part === "more" ? String(1000 - homePageSize) : String(homePageSize),
  }).toString();
  return readListings(url, { headers: { apikey: key }, credentials: "omit", signal });
}
