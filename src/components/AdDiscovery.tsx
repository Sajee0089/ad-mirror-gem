import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Flag, MapPin, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import type { DbAd } from "@/lib/adCards";
import { adParents, reportLinks, safety } from "@/lib/adDiscovery";

import type { Discovery } from "@/lib/discoverySeed";

function SafetyNotice({ slug }: { slug: string }) {
  return (
    <section data-nosnippet="" aria-label={safety.heading}
      className="my-4 rounded-xl border border-border bg-card px-4 py-3 text-sm">
      <h2 className="flex items-center gap-2 font-semibold text-foreground">
        <ShieldCheck aria-hidden="true" className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
        {safety.heading}
      </h2>
      <p className="mt-2 leading-relaxed text-muted-foreground">{safety.en}</p>
      <p lang="si" className="mt-1.5 leading-6 text-muted-foreground">{safety.si}</p>
      <details className="group mt-2 border-t border-border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-primary dark:text-rose-400 [&::-webkit-details-marker]:hidden">
          <Flag aria-hidden="true" className="h-4 w-4" />{safety.report}
          <ChevronDown aria-hidden="true" className="ml-auto h-4 w-4 group-open:rotate-180" />
        </summary>
        <p className="text-muted-foreground">{safety.help}</p>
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
  const links = [...adParents(ad, data?.townPath), ["/", "Browse all SL ads"], ["/blogs", "Ad guides"]];
  return (
    <>
      <SafetyNotice slug={slug} />
      <nav aria-label="Browse more" className="mb-6">
        <h2 className="mb-3 text-lg font-semibold">Browse more</h2>
        <div className="flex flex-wrap gap-2">
          {links.map(([path, label]) => (
            <Link key={path} to={path} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-medium hover:border-primary hover:text-primary">
              {label}
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
            </Link>
          ))}
        </div>
      </nav>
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
    </>
  );
}
