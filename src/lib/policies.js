import { createElement as h } from "react";

// Shared by the static build and the interactive pages. These helpers
// render ordinary text nodes so there is no raw policy HTML to inject.
const paragraph = text => h("p", null, text);
const heading = (text, id) => h("h2", { id, className: "text-xl font-semibold text-foreground mt-6 scroll-mt-24" }, text);
const list = (...items) => h("ul", { className: "list-disc pl-5 space-y-1" },
  ...items.map(text => h("li", null, text)));
const field = (label, description) => [h("strong", { key: "label" }, label), " " + description];

export const privacyPage = {
  path: "/privacy",
  title: "Privacy Policy | Ads SL",
  description: "Read the Ads SL privacy policy covering account data, cookies and third-party services.",
  h1: "Privacy Policy",
  body: h("div", { className: "prose prose-sm max-w-none text-muted-foreground space-y-4" },
    h("p", null, h("em", null, "Last updated: ", h("time", { dateTime: "2026-03" }, "March 2026"))),
    paragraph("At Ads SL (\"we\", \"our\", \"us\"), we respect your privacy and are committed to protecting your personal data. This privacy policy explains how we collect, use, and safeguard your information when you use our platform."),

    heading("1. Information We Collect"),
    paragraph("We collect the following types of information:"),
    list(
      field("Account Information:", "Email address and password when you register."),
      field("Ad Content:", "Titles, descriptions, images, contact phone numbers, and location data you provide when posting ads."),
      field("Usage Data:", "Pages visited, ads viewed, and interaction patterns to improve our service."),
      field("Device Information:", "Browser type, operating system, and IP address for security and analytics."),
    ),

    heading("2. How We Use Your Information"),
    list(
      "To provide and maintain our classified ads platform",
      "To display your ads to potential buyers and service seekers",
      "To communicate with you about your account and ads",
      "To prevent fraud, spam, and misuse of our platform",
      "To improve our services and user experience",
    ),

    heading("3. Information Sharing"),
    paragraph("We do not sell your personal information. Your contact details (such as phone numbers) are displayed only on your published ads as you've provided them. We may share anonymized, aggregated data for analytics purposes."),

    heading("4. Data Security"),
    paragraph("We implement industry-standard security measures to protect your data, including encryption, secure authentication, and regular security audits. However, no method of transmission over the internet is 100% secure."),

    heading("5. Your Rights"),
    paragraph("You have the right to:"),
    list(
      "Access your personal data",
      "Update or correct your information",
      "Delete your account and associated data",
      "Opt out of marketing communications",
    ),

    heading("6. Cookies"),
    paragraph("We use essential cookies to maintain your session and preferences. We may use analytics cookies to understand how users interact with our platform. You can manage cookie preferences through your browser."),

    heading("7. Contact Us"),
    paragraph("If you have questions about this privacy policy, please contact us at support@ads-sl.com."),
  ),
};

export const termsPage = {
  path: "/terms",
  title: "Terms of Service | Ads SL",
  description: "Terms of service governing use of Ads SL, the free classified ads platform for Sri Lanka.",
  h1: "Terms of Service",
  body: h("div", { className: "prose prose-sm max-w-none text-muted-foreground space-y-4" },
    h("p", null, h("em", null, "Last updated: ", h("time", { dateTime: "2026-03" }, "March 2026"))),
    paragraph("Welcome to Ads SL. By accessing or using our classified ads platform at ads-sl.com, you agree to be bound by these Terms of Service. Please read them carefully before using our services."),

    heading("1. Acceptance of Terms"),
    paragraph("By creating an account, posting ads, or browsing our platform, you agree to these terms. If you do not agree, please do not use our services."),

    heading("2. User Accounts"),
    list(
      "You must provide accurate information when creating an account",
      "You are responsible for maintaining the security of your account",
      "You must be at least 18 years old to use our platform",
      "One person may not maintain multiple accounts",
    ),

    heading("3. Ad Posting Guidelines", "posting-rules"),
    list(
      "All ads must be truthful and not misleading",
      "You must not post illegal content or services",
      "Images must be relevant and appropriate",
      "Contact information provided must be genuine",
      "Duplicate or spam ads will be removed",
      "Ads are subject to review and approval by our moderation team",
    ),

    heading("4. Prohibited Content"),
    paragraph("The following content is strictly prohibited:"),
    list(
      "Illegal goods or services",
      "Fraudulent or deceptive listings",
      "Content that infringes on intellectual property rights",
      "Harassment, hate speech, or threats",
      "Content involving minors",
    ),

    heading("5. Platform Liability"),
    paragraph("Ads SL acts as a platform connecting buyers and sellers. We do not participate in, verify, or guarantee any transactions between users. Users engage in transactions at their own risk. Ads SL is not responsible for disputes, fraud, or misconduct between users."),

    heading("6. Content Moderation"),
    paragraph("We reserve the right to remove any ad, suspend any account, or block any user at our discretion. Ads that violate our guidelines will be rejected or removed without notice."),

    heading("7. Intellectual Property"),
    paragraph("By posting content on Ads SL, you grant us a non-exclusive license to display and distribute your content on our platform. You retain ownership of your content."),

    heading("8. Changes to Terms"),
    paragraph("We may update these terms from time to time. Continued use of Ads SL after changes constitutes acceptance of the new terms."),

    heading("9. Contact"),
    paragraph("For questions about these terms, contact us at support@ads-sl.com."),
  ),
};
