import { categorySlugMap, districts, districtToSlug } from "./catalog.js";
import { formatPrice } from "./listing.js";
import { cityLinks } from "./localPages.js";
import { collectionSchema } from "./searchContent.js";

const places = {
  Colombo: ["කොළඹ", "கொழும்பு"], Gampaha: ["ගම්පහ", "கம்பஹா"], Kalutara: ["කළුතර", "களுத்துறை"],
  Kandy: ["මහනුවර", "கண்டி"], Matale: ["මාතලේ", "மாத்தளை"], "Nuwara Eliya": ["නුවරඑළිය", "நுவரெலியா"],
  Galle: ["ගාල්ල", "காலி"], Matara: ["මාතර", "மாத்தறை"], Hambantota: ["හම්බන්තොට", "அம்பாந்தோட்டை"],
  Jaffna: ["යාපනය", "யாழ்ப்பாணம்"], Kilinochchi: ["කිලිනොච්චිය", "கிளிநொச்சி"], Mannar: ["මන්නාරම", "மன்னார்"],
  Mullaitivu: ["මුලතිව්", "முல்லைத்தீவு"], Vavuniya: ["වවුනියාව", "வவுனியா"], Batticaloa: ["මඩකලපුව", "மட்டக்களப்பு"],
  Ampara: ["අම්පාර", "அம்பாறை"], Trincomalee: ["ත්‍රිකුණාමලය", "திருகோணமலை"], Kurunegala: ["කුරුණෑගල", "குருநாகல்"],
  Puttalam: ["පුත්තලම", "புத்தளம்"], Anuradhapura: ["අනුරාධපුරය", "அனுராதபுரம்"], Polonnaruwa: ["පොළොන්නරුව", "பொலன்னறுவை"],
  Badulla: ["බදුල්ල", "பதுளை"], Monaragala: ["මොනරාගල", "மொனராகலை"], Ratnapura: ["රත්නපුර", "இரத்தினபுரி"],
  Kegalle: ["කෑගල්ල", "கேகாலை"], Online: ["මාර්ගගත", "இணையவழி"],
};
const labels = {
  Spa: ["ස්පා", "ஸ்பா"], "Live Cam": ["සජීවී වීඩියෝ", "நேரலைக் காணொளி"],
  "Girls Personal": ["කාන්තා පෞද්ගලික දැන්වීම්", "பெண்களின் தனிப்பட்ட விளம்பரங்கள்"],
  "Boys Personal": ["පිරිමි පෞද්ගලික දැන්වීම්", "ஆண்களின் தனிப்பட்ட விளம்பரங்கள்"],
  "Shemale Personal": ["සංක්‍රාන්ති ලිංගික කාන්තාවන්ගේ දැන්වීම්", "திருநங்கைகளின் விளம்பரங்கள்"],
  "Marriage Proposals": ["මංගල යෝජනා", "திருமண முன்மொழிவுகள்"], Rooms: ["කාමර", "அறைகள்"],
  "Toys & Accessories": ["සෙල්ලම් බඩු සහ උපාංග", "விளையாட்டுப் பொருட்களும் துணைப்பொருட்களும்"],
};

const copy = {
  si: {
    h1: "ශ්‍රී ලංකාවේ ලුහුඬු දැන්වීම්",
    description: "ඔබට ළඟම ඇති දැන්වීම් සොයා ගැනීමට දිස්ත්‍රික්කය හෝ නගරය තෝරන්න. මිල ගණන් සසඳා දැන්වීම පළ කළ අය සමඟ කෙළින්ම කතා කරන්න.",
    latest: "අලුත්ම දැන්වීම්", areas: "දිස්ත්‍රික්ක අනුව", towns: "නගර අනුව", types: "දැන්වීම් වර්ග",
    all: "සියලු දිස්ත්‍රික්ක", more: "තවත් දැන්වීම් බලන්න", help: "උදව් ලබාගන්න", retry: "නැවත උත්සාහ කරන්න",
    posting: "දැන්වීමක් පළ කරන්නේ කොහොමද?",
    steps: "ඔබේ ගිණුමට පිවිස Post Ad තෝරන්න. දැන්වීම් වර්ගයත්, අදාළ දිස්ත්‍රික්කය සහ නගරයත් තෝරන්න. මිල රුපියල්වලින් සඳහන් කර දුරකථන අංකය සහ ඡායාරූපයක් එක් කරන්න. දැන්වීම යැවූ පසු My Ads යටතේ එය අනුමත වී ඇත්දැයි බලන්න.",
    safe: "සැක සහිත දැන්වීමක් දුටුවොත්",
    advice: "කල්තියා මුදල් යවන්න එපා. බැංකු විස්තර හෝ OTP කේත ලබා දෙන්න එපා. දැන්වීමේ පහළ ඇති Report this ad තෝරා සිදුවූ දේ කෙටියෙන් ලියා WhatsApp හෝ ඊමේල් මඟින් Ads SL වෙත යවන්න.",
    note: "දැන්වීම්වල මාතෘකා පළ කළ භාෂාවෙන්ම පෙන්වයි.",
  },
  ta: {
    h1: "இலங்கையின் வகைப்படுத்தப்பட்ட விளம்பரங்கள்",
    description: "உங்களுக்கு அருகிலுள்ள விளம்பரங்களைக் கண்டறிய மாவட்டம் அல்லது நகரத்தைத் தேர்ந்தெடுக்கவும். விலைகளை ஒப்பிட்டு விளம்பரதாரரை நேரடியாகத் தொடர்புகொள்ளவும்.",
    latest: "சமீபத்திய விளம்பரங்கள்", areas: "மாவட்டங்கள்", towns: "நகரங்கள்", types: "விளம்பர வகைகள்",
    all: "அனைத்து மாவட்டங்களும்", more: "மேலும் விளம்பரங்கள்", help: "உதவி பெறுங்கள்", retry: "மீண்டும் முயல்க",
    posting: "விளம்பரம் வெளியிடுவது எப்படி?",
    steps: "உங்கள் கணக்கில் உள்நுழைந்து Post Ad என்பதைத் தேர்ந்தெடுக்கவும். விளம்பர வகை, மாவட்டம் மற்றும் நகரத்தைத் தேர்வு செய்யவும். விலையை ரூபாயில் குறிப்பிட்டு, தொலைபேசி எண்ணையும் புகைப்படத்தையும் சேர்க்கவும். அனுப்பிய பிறகு My Ads பகுதியில் ஒப்புதல் நிலையைப் பார்க்கலாம்.",
    safe: "சந்தேகத்திற்குரிய விளம்பரத்தைக் கண்டால்",
    advice: "முன்கூட்டியே பணம் அனுப்ப வேண்டாம். வங்கி விவரங்களையோ OTP குறியீட்டையோ பகிர வேண்டாம். விளம்பரத்தின் கீழே உள்ள Report this ad என்பதைத் தேர்வு செய்து நடந்ததைச் சுருக்கமாக எழுதி, WhatsApp அல்லது மின்னஞ்சல் மூலம் Ads SL குழுவுக்கு அனுப்பவும்.",
    note: "விளம்பரத் தலைப்புகள் வெளியிடப்பட்ட மொழியிலேயே காட்டப்படுகின்றன.",
  },
};

export function localizedHome(lang, inventory, filter = "") {
  const t = copy[lang];
  const path = "/" + lang;
  const index = lang === "si" ? 0 : 1;
  const place = name => places[name]?.[index] || name;
  const items = inventory.filter(item => item.status === "approved" && item.title && /^[a-z0-9_-]+$/i.test(item.slug || ""));
  const visible = filter ? items.filter(item => item.location === filter) : items.slice(0, 15);
  const links = visible.map(ad => ["/ad/" + ad.slug, ad.title,
    [ad.city !== ad.location && ad.city, place(ad.location), formatPrice(ad.price_lkr)].filter(Boolean).join(" · ")]);
  const available = districts.filter(name => items.some(item => item.location === name));
  const groups = [
    { heading: t.areas, links: available.map(name => ["/district/" + districtToSlug(name), place(name)]) },
    { heading: t.towns, links: cityLinks(items).map(([url, label]) => [url, label.replace(/ ads$/, "")]) },
    { heading: t.types, links: Object.entries(categorySlugMap).filter(([name]) => items.some(ad => ad.category === name))
      .map(([name, slug]) => ["/" + slug, labels[name]?.[index] || name]) },
  ].filter(group => group.links.length);
  const sections = [[t.posting, t.steps], [t.safe, t.advice]];
  const schema = collectionSchema(path, t, visible, "ad");
  return { ...t, lang, path, title: t.h1 + " | Ads SL", intro: t.description, links, groups, sections,
    options: available.map(name => [name, place(name)]),
    schema: schema ? { ...schema, inLanguage: lang } : null };
}
