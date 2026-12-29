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
    const link = "flex min-h-11 items-center justify-center gap-2 rounded-lg border bg-card px-2 py-2 text-sm sm:text-base font-semibold tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";
    return (
      <div className="grid gap-2">
        <a href={call} className={`${link} border-primary text-primary hover:bg-primary/5 dark:text-rose-400`}>
          <Phone aria-hidden="true" className="h-4 w-4" /> Call +{digits}
        </a>
        <a
          href={whatsapp} target="_blank" rel="noopener noreferrer"
          className={`${link} border-green-600 text-green-700 hover:bg-green-500/5 dark:text-green-400`}
        >
          <span aria-hidden="true" className="relative grid h-[18px] w-[18px] place-items-center">
            <MessageCircle className="absolute h-full w-full" />
            <Phone className="h-2.5 w-2.5" fill="currentColor" />
          </span>
          WhatsApp +{digits}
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
