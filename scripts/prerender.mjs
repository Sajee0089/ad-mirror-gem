// Keep the app shell independent of a specific page. Interactive routes
// use it directly and the public renderer adds per-request metadata.
import { readFileSync, writeFileSync } from "node:fs";
import { categorySlugMap, districts, districtToSlug } from "../src/lib/catalog.js";
import { renderHtml } from "./render-html.mjs";

const STATIC_PAGES = [
  {
    path: "/",
    title: "Ads SL | Free Classified Ads Sri Lanka — Spa Ads, Personal Ads",
    description:
      "Ads SL is Sri Lanka's free classified ads platform. Browse spa ads, personal ads, marriage proposals, rooms and more across all 25 districts. Post your ad free.",
    h1: "Ads SL — Free Classified Ads in Sri Lanka",
    intro:
      "Browse and post free classified ads across Sri Lanka. Find spa services, personal ads, marriage proposals, rooms for rent and more in Colombo, Kandy, Galle and all 25 districts.",
  },
  {
    path: "/about",
    title: "About Ads SL | Sri Lanka's Free Classifieds",
    description:
      "Learn about Ads SL, Sri Lanka's free classified ads platform connecting buyers and sellers across all 25 districts.",
    h1: "About Ads SL",
    intro:
      "Ads SL is a free classified ads platform built for Sri Lanka, helping people post and discover spa, personal, marriage, room and other listings safely.",
  },
  {
    path: "/contact",
    title: "Contact Ads SL | Support & WhatsApp",
    description:
      "Get in touch with Ads SL via WhatsApp at +94 78 966 3179 for help posting or managing your classified ad.",
    h1: "Contact Ads SL",
    intro:
      "For help posting, editing or removing an ad, contact our support team on WhatsApp at +94 78 966 3179.",
  },
  {
    path: "/privacy",
    title: "Privacy Policy | Ads SL",
    description: "Read the Ads SL privacy policy covering account data, cookies and third-party services.",
    h1: "Privacy Policy",
    intro: "This page explains how Ads SL collects, uses and protects your personal information.",
  },
  {
    path: "/terms",
    title: "Terms of Service | Ads SL",
    description: "Terms of service governing use of Ads SL, the free classified ads platform for Sri Lanka.",
    h1: "Terms of Service",
    intro: "By using Ads SL you agree to these terms which govern posting, viewing and contacting through ads.",
  },
];

const template = readFileSync("dist/index.html", "utf8");
writeFileSync("dist/app.html", template);
for (const page of STATIC_PAGES) {
  const links = page.path === "/" ? [
    ...Object.entries(categorySlugMap).map(([name, slug]) => [`/${slug}`, name]),
    ...districts.map(name => [`/district/${districtToSlug(name)}`, name]),
    ["/blogs", "Blog"],
  ] : [];
  const html = renderHtml(template, { ...page, links });
  const file = page.path === "/" ? "index" : page.path.slice(1);
  writeFileSync(`dist/${file}.html`, html);
}
