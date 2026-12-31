import Navbar from "@/components/Navbar";
import PageSeo from "@/components/PageSeo";
import { aboutPage } from "@/lib/homeSearch";
import { Link } from "react-router-dom";
import { homeDirectory } from "@/lib/localPages";
import { usePublicResults } from "@/components/PublicResults";

const About = () => {
  const { data = [] } = usePublicResults<{ status: string; slug: string }>("browse", {});
  const directory = homeDirectory(data.filter(ad => ad.status === "approved" && /^[a-z0-9_-]+$/i.test(ad.slug)));
  return (
    <div className="min-h-screen bg-background">
      <PageSeo title={aboutPage.title} description={aboutPage.description}
        canonical={aboutPage.schema.url} schema={aboutPage.schema} />

      <Navbar />

      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-foreground mb-6">About Ads SL</h1>

        <div className="prose prose-sm max-w-none text-muted-foreground space-y-4">
          <p>{aboutPage.intro}</p>
          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-lg font-semibold text-foreground">{aboutPage.findHeading}</h2>
            <p className="my-2 leading-relaxed">{aboutPage.find}</p>
            <nav aria-label="Browse Ads SL" className="flex flex-wrap items-center gap-x-4">
              {aboutPage.browseLinks.map(([path, name]) => (
                <a key={path} href={path} className="py-2 font-medium text-primary hover:underline dark:text-rose-400">{name}</a>
              ))}
            </nav>
          </section>
          <h2 className="text-xl font-semibold text-foreground mt-6">How to post an ad in Sri Lanka</h2>
          <p>{aboutPage.posting}</p>
          <p className="flex flex-wrap gap-4">
            <Link className="underline" to="/contact">Contact support</Link>
            <Link className="underline" to="/blogs">Read the guides</Link>
          </p>

          <h2 className="text-xl font-semibold text-foreground mt-6">How to compare listings</h2>
          <p>Choose the same category and district before comparing prices. For a room, check whether the listed price is per night or per month. Confirm any deposit, the exact location and availability with the advertiser.</p>

          <h2 className="text-xl font-semibold text-foreground mt-6">Report a suspicious ad</h2>
          <p>{aboutPage.report}</p>

          {directory.map(({ heading, links }) => (
            <nav key={heading} aria-label={heading}>
              <h2 className="text-xl font-semibold text-foreground mt-6">{heading}</h2>
              <div className="flex flex-wrap gap-2 mt-2">
                {links.map(([path, label]) => (
                  <Link key={path} to={path} className="text-sm px-3 py-2 rounded-full bg-secondary text-secondary-foreground hover:underline">
                    {label}
                  </Link>
                ))}
              </div>
            </nav>
          ))}
        </div>

        <footer className="mt-12 border-t border-border pt-6 pb-4 text-muted-foreground text-xs flex flex-wrap gap-2">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span>·</span>
          <Link to="/privacy" className="hover:text-primary">Privacy Policy</Link>
          <span>·</span>
          <Link to="/terms" className="hover:text-primary">Terms of Service</Link>
          <span>·</span>
          <Link to="/blogs" className="hover:text-primary">Blog</Link>
        </footer>
      </div>
    </div>
  );
};

export default About;
