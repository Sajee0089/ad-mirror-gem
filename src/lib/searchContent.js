// Keep the initial HTML and the titles after client navigation consistent.
const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter("si", { granularity: "grapheme" }) : null;
export function excerpt(text, max) {
  const value = (text || "").replace(/\s+/g, " ").trim();
  if (value.length <= max) return value;
  let part = "";
  for (const token of segmenter?.segment(value) ?? value) {
    const segment = typeof token === "string" ? token : token.segment;
    if (part.length + segment.length >= max) break;
    part += segment;
  }
  const lastSpace = part.lastIndexOf(" ");
  if (lastSpace >= max * 0.55) part = part.slice(0, lastSpace);
  return part.replace(/[\s|,.:–—-]+$/u, "") + "…";
}

export function searchTitle(title, location = "") {
  const name = title.replace(/\s*[|–—-]\s*(?:ads-sl\.com|ads sl(?: blog)?)\s*$/i, "").trim() || title;
  const suffix = (location && location.length <= 24 ? " | " + location : "") + " | Ads SL";
  return excerpt(name, 66 - suffix.length) + suffix;
}

export function directoryMeta(category, district) {
  const heading = (category || "Classified") + " ads in " + (district || "Sri Lanka");
  return {
    h1: heading, title: searchTitle(heading),
    description: "Browse " + heading + ". Compare listings by location and check the price and contact details in each ad.",
  };
}

// Neighboring guides or other online listings. An ad never links to itself.
// Sort online ads by category first so the closest matches appear together.
export function relatedLinks(items, slug, kind) {
  const list = items.filter(item => /^[a-z0-9_-]+$/i.test(item.slug || "") && item.title);
  const index = list.findIndex(item => item.slug === slug);
  const picks = index < 0 ? list.slice(0, 2) : [list[index - 1], list[index + 1]];
  return picks.filter(Boolean).map(item => ["/" + kind + "/" + item.slug, excerpt(item.title, 82)]);
}

// Preserve authors' plain text. Interpret numbered headings and only link
// supported Ads SL paths. Never inject article text as HTML.
export function articleBlocks(content) {
  return content.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const heading = line.length <= 100 && /^(?:\d{1,2}\.\s+|Frequently asked questions\b|How to |How should |Example \d+ [—–]|Safety Tips\b|\d+ questions to ask\b|Which spa package\b|What belongs in\b)/i.test(line);
    const parts = line.split(/(https:\/\/www\.ads-sl\.com\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?)(?=[\s).,"”]|$)/gi);
    return { heading, parts };
  });
}
