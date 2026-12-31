import { languages } from "@/lib/homeSearch";

export default function Languages({ active = "en" }: { active?: string }) {
  return (
    <nav aria-label="English / සිංහල / தமிழ்" className="flex flex-wrap items-center gap-x-4 text-sm">
      {languages.map(([lang, path, name]) => active === lang
        ? <span key={lang} lang={lang} aria-current="page" className="font-semibold">{name}</span>
        : <a key={lang} href={path} hrefLang={lang} lang={lang}
            className="inline-flex min-h-10 items-center text-primary underline-offset-4 hover:underline dark:text-rose-400">{name}</a>)}
    </nav>
  );
}
