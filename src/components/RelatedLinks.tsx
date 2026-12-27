import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { relatedLinks } from "@/lib/searchContent";

export default function RelatedLinks({ kind, slug }: { kind: "ad" | "blog"; slug: string }) {
  const { data } = useQuery({
    queryKey: ["related-public-links", kind],
    queryFn: async () => {
      const { data, error } = kind === "ad"
        ? await supabase.from("ads").select("slug,title").eq("status", "approved")
            .eq("location", "Online").not("slug", "is", null).order("category").order("slug").limit(60)
        : await supabase.from("blog_posts").select("slug,title").not("slug", "is", null)
            .order("created_at", { ascending: false }).order("id").limit(60);
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
    retry: false,
  });
  const links = relatedLinks(data ?? [], slug, kind);
  if (!links.length) return null;
  return (
    <section className="mt-6 mb-6 border-t pt-4">
      <h2 className="text-lg font-semibold mb-2">{kind === "blog" ? "More guides" : "More online ads"}</h2>
      <ul className="space-y-2 text-sm">
        {links.map(([path, label]) => (
          <li key={path}><Link to={path} className="text-primary hover:underline break-words">{label}</Link></li>
        ))}
      </ul>
    </section>
  );
}
