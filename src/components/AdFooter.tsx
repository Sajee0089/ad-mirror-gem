import { Mail, MessageCircle, Phone } from "lucide-react";
import { adCopyrightYear, adFooter } from "@/lib/adFooter";

export default function AdFooter() {
  return (
    <footer className="ad-footer">
      <div className="ad-footer-inner" data-nosnippet="">
        <div className="ad-footer-sections">
          <section>
            <h2>About Ads SL</h2>
            <p>{adFooter.about}</p>
            <nav aria-label="Browse Ads SL" className="ad-footer-featured">
              {adFooter.highlights.map(([href, label, lang]) => (
                <a key={href} href={href} lang={lang}>{label}</a>
              ))}
            </nav>
          </section>
          <section>
            <h2>Contact Ads SL</h2>
            <address>
              {adFooter.contact.map(([href, label, value]) => (
                <a key={href} href={href} aria-label={`Ads SL support by ${label} ${value}`}
                  target={href.startsWith("https:") ? "_blank" : undefined} rel="noopener noreferrer">
                  {href.startsWith("mailto:") ? <Mail aria-hidden="true" size={18} /> : (
                    <span aria-hidden="true" className="relative grid size-[18px] place-items-center">
                      <MessageCircle size={18} className="absolute" />
                      <Phone size={10} fill="currentColor" />
                    </span>
                  )}
                  {label} <strong>{value}</strong>
                </a>
              ))}
            </address>
          </section>
          {adFooter.menus.map(({ title, links }) => (
            <nav aria-label={title} key={title}>
              <h2>{title}</h2>
              {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
            </nav>
          ))}
        </div>
        <div className="ad-footer-end">
          <p>© {adCopyrightYear()} <strong>Ads SL</strong>. All rights reserved.</p>
          <p>Find us on Google <a href={adFooter.google} rel="nofollow noopener noreferrer" target="_blank">Ads SL</a></p>
        </div>
      </div>
    </footer>
  );
}
