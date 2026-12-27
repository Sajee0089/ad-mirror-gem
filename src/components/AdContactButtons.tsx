import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { internationalDigits } from "@/lib/contactPhone";

export default function AdContactButtons({ phone }: { phone: string }) {
  const digits = internationalDigits(phone);
  if (!digits) {
    return <p className="text-sm text-muted-foreground">The publisher’s contact number is incomplete or invalid.</p>;
  }

  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <Button asChild className="flex-1 gap-2">
        <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="w-4 h-4" /> WhatsApp
        </a>
      </Button>
      <Button asChild variant="outline" className="flex-1 gap-2">
        <a href={`tel:+${digits}`}>
          <Phone className="w-4 h-4" /> {phone}
        </a>
      </Button>
    </div>
  );
}
