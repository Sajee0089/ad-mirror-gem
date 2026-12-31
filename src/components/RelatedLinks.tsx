import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { relatedLinks } from "@/lib/searchContent";

export default function RelatedLinks({ slug }: { slug: string }) {
  const { data: destinations = [] } = useQuery<string[][]>({
    queryKey: ["guide-destinations", slug],
    queryFn: async ({ signal }) => {
      const response = await fetch("/listing-feed?" + new URLSearchParams({ part: "guide", slug }),
        { signal, credentials: "omit" });
      if (!response.ok) return [];
      const links = await response.json();
      return Array.isArray(links) ? links : [];
    },
    staleTime: 30_000,
    retry: false,
  });
  const { data } = useQuery({
    queryKey: ["related-public-links", "blog"],
    queryFn: async () => {
      const { data, error } = await supabase.from("blog_posts").select("slug,title").not("slug", "is", null)
      .order("created_at", { ascending: false }).order("id").limit(60);
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
    retry: false,
  });
  const links = relatedLinks(data ?? [], slug, "blog");
  return (
    <>
      {[{ heading: "Explore Ads SL", items: destinations }, { heading: "More guides", items: links }]
        .map(({ heading, items }) => items.length > 0 && (
          <nav key={heading} aria-label={heading} className="my-6 border-t pt-4">
            <h2 className="mb-2 text-lg font-semibold">{heading}</h2>
            <ul className="space-y-2 text-sm">
              {items.map(([path, label]) => (
                <li key={path}><Link to={path} className="break-words text-primary hover:underline dark:text-rose-400">{label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
    </>
  );
}
