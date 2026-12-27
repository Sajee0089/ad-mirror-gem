import { categorySlugMap, districts } from "./catalog.js";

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

// Never forward arbitrary query parameters, column names or session credentials.
export function validRequest(part, { slug, category, district } = {}) {
  switch (part) {
    case "first":
    case "more":
    case "blogs":
      return true;
    case "ad":
    case "blog":
      return typeof slug === "string" && /^[a-z0-9_-]+$/i.test(slug);
    case "directory":
      return !!(category || district)
        && (category === undefined || (typeof category === "string" && Object.hasOwn(categorySlugMap, category)))
        && (district === undefined || districts.includes(district));
    default:
      return false;
  }
}

export function publicListings(origin, key, part, signal, filters = {}) {
  if (!validRequest(part, filters)) throw new Error("Unknown public page");
  const blog = part === "blogs" || part === "blog";
  const single = part === "blog" || part === "ad";
  const url = new URL(blog ? "/rest/v1/blog_posts" : "/rest/v1/ads", origin);
  const query = new URLSearchParams({
    select: blog ? "id,title,slug,excerpt,content,author,image_url,created_at,updated_at" : fields,
    order: blog ? "created_at.desc,id.asc" : "approved_at.desc.nullslast,id.asc",
    offset: part === "more" ? String(homePageSize) : "0",
    limit: single ? "1" : part === "first" ? String(homePageSize) : part === "more" ? String(1000 - homePageSize) : "1000",
    slug: single ? "eq." + filters.slug : "not.is.null",
  });
  if (!blog) query.set("status", "eq.approved");
  if (part === "directory") {
    if (filters.district) query.set("location", "eq." + filters.district);
    if (filters.category) query.set("category", "eq." + filters.category);
  }
  url.search = query.toString();
  return readListings(url, { headers: { apikey: key }, credentials: "omit", signal });
}
