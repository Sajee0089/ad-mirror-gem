import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Flag, Grid2X2, List, MapPin, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import type { DbAd } from "@/lib/adCards";
import { adBrowseLinks, reportLinks, safety } from "@/lib/adDiscovery";
import { adQuestions } from "@/lib/adFooter";
import type { Discovery } from "@/lib/discoverySeed";

function SafetyNotice({ slug }: { slug: string }) {
  return (
    <section id="ad-safety" data-nosnippet="" aria-label={safety.heading} className="ad-safety">
      <h2 className="flex items-center gap-2">
        <ShieldCheck aria-hidden="true" className="h-5 w-5" />
        {safety.heading}
      </h2>
      {safety.paragraphs.map(([lang, text]) => <p key={text} lang={lang}>{text}</p>)}
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
          <Flag aria-hidden="true" className="h-4 w-4" />{safety.report}
          <ChevronDown aria-hidden="true" className="ml-auto h-4 w-4 group-open:rotate-180" />
        </summary>
        <p>{safety.help}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {reportLinks(slug).map(([href, label]) => (
            <a key={label} href={href} target={href.startsWith("https:") ? "_blank" : undefined}
              rel="nofollow noopener noreferrer"
              className="flex min-h-11 flex-auto items-center justify-center rounded-lg bg-nav px-3 text-xs font-semibold text-white hover:opacity-90">
              {label}
            </a>
          ))}
        </div>
      </details>
    </section>
  );
}

export default function AdDiscovery({ ad, seed }: { ad: Pick<DbAd, "slug" | "location" | "city" | "category">; seed?: Discovery }) {
  const slug = ad.slug!;
  const { data } = useQuery<Discovery | null>({
    queryKey: ["ad-discovery", slug],
    initialData: seed?.slug === slug ? seed : undefined,
    queryFn: async ({ signal }) => {
      const response = await fetch("/listing-feed?" + new URLSearchParams({ part: "related", slug }),
        { credentials: "omit", signal });
      if (!response.ok) return null;
      const result = await response.json();
      return result?.slug === slug && Array.isArray(result.matches) ? result : null;
    },
    retry: false, staleTime: 30_000, refetchOnWindowFocus: false,
  });
  const { primary, nearby } = adBrowseLinks(ad, data?.townPath);
  return (
    <>
      {!!data?.matches.length && (
        <section aria-label="Similar ads" className="mb-6">
          <h2 className="mb-3 text-lg font-semibold">Similar ads</h2>
          <ul className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            {data.matches.map(item => (
              <li key={item.slug} className="min-w-0">
                <Link to={"/ad/" + item.slug} className="flex h-full items-center gap-3 rounded-xl border border-border bg-card p-2 hover:border-primary">
                  <img src={item.image || "/placeholder.svg"} alt="" width="72" height="72"
                    loading="lazy" decoding="async" referrerPolicy="no-referrer"
                    onError={event => { if (event.currentTarget.getAttribute("src") !== "/placeholder.svg") event.currentTarget.src = "/placeholder.svg"; }}
                    className="h-[72px] w-[72px] shrink-0 rounded-lg bg-muted object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 break-words text-sm font-semibold leading-snug">{item.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
                        <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.place}</span>
                      </span>
                      {item.price && <span className="font-semibold text-primary dark:text-rose-400">{item.price}</span>}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section id="ad-faq" data-nosnippet="" className="mb-6 scroll-mt-24 border-t border-border pt-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {adQuestions.map(([question, answer]) => (
            <details key={question} className="group cursor-pointer rounded border p-4">
              <summary className="font-medium text-foreground group-open:text-primary">{question}</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <SafetyNotice slug={slug} />
      <nav aria-label="Browse more ads" className="ad-browse">
        <h2>Browse more ads</h2>
        <div className="ad-browse-options">
          {primary.map(([href, label]) => {
            const Icon = href === "/" ? List : href.startsWith("/district/") ? MapPin : Grid2X2;
            return (
              <a key={href} href={href}>
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                {label}
              </a>
            );
          })}
        </div>
        {nearby.length > 0 && (
          <div className="ad-browse-local">
            {nearby.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
          </div>
        )}
      </nav>
    </>
  );
}
