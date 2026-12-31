import { publicListings, validRequest } from "../src/lib/publicListings.js";
import { guideDestinations } from "../src/lib/guides.js";
import { discoveryFor, inventory } from "../scripts/related-ads.mjs";

export default async function handler(req, res) {
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).end();
  const { part } = req.query;
  if (part === "guide") {
    if (!validRequest("blog", req.query)) return res.status(400).end();
    return res.status(200).json(guideDestinations(req.query.slug, await inventory().catch(() => [])));
  }
  if (part === "related") {
    if (!validRequest("ad", req.query)) return res.status(400).end();
    return res.status(200).json(await discoveryFor(req.query.slug));
  }
  if (!validRequest(part, req.query)) return res.status(400).end();

  try {
    const data = await publicListings(
      process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      part, AbortSignal.timeout(8000), req.query
    );
    return res.status(200).json(data);
  } catch {
    return res.status(503).json({ error: "Listings temporarily unavailable" });
  }
}
