import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { internationalDigits } from "@/lib/contactPhone";

export default function AdContactButtons({ phone, detailed = false }: { phone: string; detailed?: boolean }) {
  const digits = internationalDigits(phone);
  if (!digits) {
    return <p className="text-sm text-muted-foreground">The publisher’s contact number is incomplete or invalid.</p>;
  }

  const call = `tel:+${digits}`;
  const whatsapp = `https://wa.me/${digits}`;
  if (detailed) {
    const number = "+" + digits.replace(/^94(\d{2})(\d{3})(\d{4})$/, "94 $1 $2 $3");
    const link = "flex flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
    const caption = "text-[11px] min-[360px]:text-xs font-medium tabular-nums [overflow-wrap:anywhere]";
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:w-[53%]">
        <a href={call} className={`${link} bg-nav hover:bg-nav/90`}>
          <span className="inline-flex items-center gap-1.5">
            <Phone aria-hidden="true" className="h-4 w-4" /> Call
          </span>
          <span className={caption}>{number}</span>
        </a>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${link} bg-emerald-700 hover:bg-emerald-800`}>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle aria-hidden="true" className="h-4 w-4" /> WhatsApp
          </span>
          <span className={caption}>{number}</span>
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <Button asChild className="flex-1 gap-2">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="w-4 h-4" /> WhatsApp
        </a>
      </Button>
      <Button asChild variant="outline" className="flex-1 gap-2">
        <a href={call}>
          <Phone className="w-4 h-4" /> {phone}
        </a>
      </Button>
    </div>
  );
}
