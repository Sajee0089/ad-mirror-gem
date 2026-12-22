import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { internationalPhone } from "@/lib/adContact";

type Props = {
  ad: { contact_phone?: string | null; contact_whatsapp?: string | null };
  modal?: boolean;
};

export default function AdContact({ ad, modal = false }: Props) {
  const phone = ad.contact_phone?.trim();
  const call = internationalPhone(phone);
  const whatsapp = internationalPhone(ad.contact_whatsapp?.trim() || phone);
  const Heading = modal ? "h3" : "h2";

  return (
    <div className={modal ? "border-t border-border pt-4" : "border-t border-border pt-4 mb-6"}>
      {call || whatsapp ? (
        <>
          <Heading className={"font-semibold text-foreground mb-3 " + (modal ? "text-sm" : "text-lg")}>Contact</Heading>
          <div className="flex flex-col sm:flex-row gap-2">
            {whatsapp && (
              <Button asChild className="flex-1 gap-2">
                <a href={"https://wa.me/" + whatsapp.slice(1)} rel="nofollow noreferrer">
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </a>
              </Button>
            )}
            {call && (
              <Button asChild variant="outline" className="flex-1 gap-2">
                <a href={"tel:" + call} aria-label={"Call " + phone}>
                  <Phone className="w-4 h-4" /> {phone}
                </a>
              </Button>
            )}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground italic">
          {phone || ad.contact_whatsapp ? "Contact number unavailable." :
            modal ? "No contact details provided for this ad." : "No contact details provided."}
        </p>
      )}
    </div>
  );
}
