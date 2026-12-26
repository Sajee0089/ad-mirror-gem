import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { publicSupabase } from "@/lib/publicSupabase";
import { guideLinks, type Guide } from "@/lib/guideLinks";

export default function GuideLinks({ current }: { current?: string }) {
  const [posts, setPosts] = useState<Guide[]>([]);
  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await publicSupabase.from("blog_posts").select("slug,title")
        .order("created_at", { ascending: false }).order("id").limit(4);
      if (active && data) setPosts(data);
    }
    void load().catch(() => { /* Optional navigation must not block the page. */ });
    return () => { active = false; };
  }, []);
  const links = guideLinks(posts, current);
  if (!links.length) return null;
  return (
    <section className="mt-6 text-sm">
      <h2 className="font-semibold text-foreground mb-2">{current ? "More guides" : "Latest guides"}</h2>
      <ul className="space-y-2">
        {links.map(({ href, text }) => <li key={href}><Link className="text-primary hover:underline" to={href}>{text}</Link></li>)}
      </ul>
    </section>
  );
}
