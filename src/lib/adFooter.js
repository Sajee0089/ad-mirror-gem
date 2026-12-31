import { homeSearch, publisher } from "./homeSearch.js";

// Keep the public HTML and the interactive listing on the same support channels.
const { telephone, email } = publisher.contactPoint;
export const adCopyrightYear = () =>
  new Intl.DateTimeFormat("en", { timeZone: "Asia/Colombo", year: "numeric" }).format(new Date());

export const adFooter = {
  about: "Browse Sri Lankan ads by town or district on Ads SL. Compare room prices, explore spa ads and personal ads, and contact advertisers directly.",
  highlights: [
    ["/", "SL Ads", "en"],
    [homeSearch.related[1][0], "Lanka Ads Guide", "en"],
    ["/si", "සිංහල", "si"],
    ["/ta", "தமிழ்", "ta"],
  ],
  contact: [
    ["mailto:" + email, "Email", email],
    ["https://wa.me/" + telephone.replace(/\D/g, ""), "WhatsApp", telephone.replace(/^(\+94)(\d{2})(\d{3})(\d{4})$/, "$1 $2 $3 $4")],
  ],
  menus: [
    {
      title: "Help & Support",
      links: [["#ad-safety", "Safety Tips"], ["#ad-faq", "FAQs"], ["/terms#posting-rules", "Posting Rules"], ["/contact", "Contact Support"]],
    },
    {
      title: "Quick Links",
      links: [["/terms", "Terms of Service"], ["/privacy", "Privacy Policy"], ["/about", "About Ads SL"], ["/blogs", "Ad Guides"]],
    },
  ],
  google: "https://www.google.com/search?q=Ads+SL+ads-sl.com",
};

export const adQuestions = [
  ["How do I contact this seller?", "Use the WhatsApp or phone button above to reach the seller directly. Always verify details before making any payments or arrangements."],
  ["Is this ad verified on Ads SL?", "A Verified Member badge refers to the advertiser. Always confirm the details of the individual listing."],
  ["How safe is buying/selling on Ads SL?", "Meet in a public place. Never share banking codes or send a deposit under pressure. Report suspicious activity to Ads SL support."],
  ["Can I report this ad?", "Choose “Report this ad” under Safety tips. Explain the issue in the draft, then send it to Ads SL support. Never include passwords or banking details."],
];
