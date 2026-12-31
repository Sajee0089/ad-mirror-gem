import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import PageSeo from "@/components/PageSeo";
import Languages from "@/components/Languages";
import { usePublicResults } from "@/components/PublicResults";
import { SITE_URL } from "@/lib/catalog";
import { localizedHome } from "@/lib/languages";

export default function LocalizedHome({ lang }: { lang: "si" | "ta" }) {
  const { data = [], isLoading, isError, refetch } = usePublicResults("browse", {});
  const [district, setDistrict] = useState("");
  const page = localizedHome(lang, data, district);
  return (
    <div className="min-h-screen bg-background">
      <PageSeo title={page.title} description={page.description} canonical={SITE_URL + page.path} schema={page.schema} />
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-5 px-4 pb-10 pt-3 leading-7" lang={lang}>
        <Languages active={lang} />
        <header>
          <h1 className="text-2xl font-bold leading-relaxed sm:text-3xl">{page.h1}</h1>
          <p className="mt-2 text-muted-foreground">{page.description}</p>
        </header>
        <section className="rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4">
            <h2 className="font-semibold">{page.latest}</h2>
            <select className="max-w-full rounded-lg border bg-background p-2 text-sm"
              aria-label={page.areas} value={district} onChange={e => setDistrict(e.target.value)}>
              <option value="">{page.all}</option>
              {page.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          {isLoading && <p className="px-4" role="status">…</p>}
          {isError && <button className="m-4 underline" onClick={() => refetch()}>{page.retry}</button>}
          <ul className="divide-y border-y">
            {page.links.map(([href, name, detail]) => (
              <li key={href}><Link className="block break-words px-4 py-3 hover:bg-secondary" to={href}>
                <span className="font-medium" dir="auto">{name}</span>
                <span className="block text-sm text-muted-foreground">{detail}</span>
              </Link></li>
            ))}
          </ul>
          <p className="p-4 text-sm leading-6 text-muted-foreground">{page.note}</p>
        </section>
        {page.groups.map(group => (
          <nav key={group.heading} aria-label={group.heading}>
            <h2 className="mb-2 font-semibold">{group.heading}</h2>
            <div className="flex flex-wrap gap-2">
              {group.links.map(([href, name]) => <Link to={href} key={href}
                className="rounded-lg bg-secondary px-3 py-2 text-sm leading-6 hover:underline">{name}</Link>)}
            </div>
          </nav>
        ))}
        {page.sections.map(([title, text]) => <section key={title} className="border-t pt-4">
          <h2 className="mb-2 text-lg font-bold leading-relaxed">{title}</h2>
          <p className="leading-8 text-muted-foreground">{text}</p>
        </section>)}
        <div className="flex flex-wrap gap-5 font-semibold">
          <Link to="/" className="underline">{page.more}</Link><Link className="underline" to="/contact">{page.help}</Link>
        </div>
      </main>
    </div>
  );
}
