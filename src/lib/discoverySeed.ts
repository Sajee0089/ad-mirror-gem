export type Discovery = {
  slug: string;
  townPath: string | null;
  matches: { slug: string; title: string; image: string | null; place: string; price: string }[];
};

// Read before React replaces the public HTML. A seed belongs to one URL only.
export function readDiscovery(): Discovery | undefined {
  const data = document.querySelector('#root > script#ad-discovery[type="application/json"]')?.textContent;
  if (!data) return;
  try {
    const seed = JSON.parse(data);
    if (seed?.slug && Array.isArray(seed.matches)) return seed;
  } catch { /* Fetch the optional links on the client instead. */ }
}
