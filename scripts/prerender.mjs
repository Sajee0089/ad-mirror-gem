// Never write route snapshots over Vercel's dynamic routes. A static host can use
// exactly the same HTML generator with one public inventory snapshot per build.
import { readFileSync, writeFileSync, mkdirSync, renameSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createServer, loadEnv } from "vite";

const dist = join(process.cwd(), "dist");
const runtime = join(process.cwd(), "seo-runtime");
const html = readFileSync(join(dist, "index.html"), "utf8");
if (!html.includes('<div id="root"></div>') || !html.includes("/assets/")) throw new Error("Invalid Vite shell");
const env = loadEnv("production", process.cwd(), "VITE_");
const settings = {
  url: env.VITE_SUPABASE_URL,
  anonKey: env.VITE_SUPABASE_PUBLISHABLE_KEY,
  adultBase: env.VITE_ADULT_BASE_URL,
};
const vercel = process.argv.includes("--vercel") || process.env.VERCEL === "1";
if (settings.anonKey?.startsWith("sb_secret_")) throw new Error("Use a public Supabase key");
if (vercel && (!(settings.url || process.env.SUPABASE_URL) ||
    !(settings.anonKey || process.env.SUPABASE_ANON_KEY))) {
  throw new Error("Missing Supabase configuration. Refusing to deploy empty catalog pages.");
}
mkdirSync(runtime, { recursive: true });
writeFileSync(join(runtime, "public.json"), JSON.stringify(settings));
writeFileSync(join(runtime, "shell.html"), html);
copyFileSync(join(dist, "logo.png"), join(dist, "logo.jpg"));

if (vercel) {
  // Vercel resolves real files before fallback rewrites. Leave / to api/render.
  renameSync(join(dist, "index.html"), join(dist, "app-shell.html"));
  rmSync(join(dist, "404.html"), { force: true });
  rmSync(join(dist, "sitemap.xml"), { force: true });
  console.log("Prepared dynamic public pages and the private app shell.");
} else {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom",
  });
  try {
    const { renderRoute, loadSnapshot } = await server.ssrLoadModule("/api/render.ts");
    const { sitemapParts, serializeSitemap } = await server.ssrLoadModule("/api/sitemap.ts");
    const { staticPages, districtSlug, validSlug } = await server.ssrLoadModule("/src/lib/searchPages.ts");
    const { CATEGORIES } = await server.ssrLoadModule("/src/config/catalog.ts");
    const { districts } = await server.ssrLoadModule("/src/data/districts.ts");
    const paths = new Set(["/", "/blog", ...Object.keys(staticPages)]);
    const snapshot = await loadSnapshot();
    for (const c of CATEGORIES) paths.add("/" + c.slug);
    for (const ad of snapshot.ads) {
      if (!validSlug(ad.slug)) continue;
      paths.add("/ad/" + encodeURIComponent(ad.slug));
      // Static files always return 200. Only emit location pages with public listings.
      if (!districts.includes(ad.location)) continue;
      paths.add("/district/" + districtSlug(ad.location));
      const cat = CATEGORIES.find((c) => c.name === ad.category);
      if (cat) paths.add("/" + districtSlug(ad.location) + "/" + cat.slug);
    }
    for (const article of snapshot.blogs) {
      if (validSlug(article.slug)) paths.add("/blog/" + encodeURIComponent(article.slug));
    }
    for (const path of paths) {
      const page = await renderRoute(path, html, snapshot);
      if (page.status !== 200) throw new Error("Unexpected static route failure");
      const dir = join(dist, path);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "index.html"), page.html);
    }
    const parts = sitemapParts(snapshot.ads, snapshot.blogs);
    mkdirSync(join(dist, "sitemaps"), { recursive: true });
    for (const key of ["index", ...parts.keys()]) {
      const filename = key === "index" ? "sitemap.xml" : "sitemaps/" + key + ".xml";
      writeFileSync(join(dist, filename), serializeSitemap(key, parts).xml);
    }
    console.log("Pre-rendered", paths.size, "pages and", parts.size, "sitemap sections.");
  } finally {
    await server.close();
  }
}
