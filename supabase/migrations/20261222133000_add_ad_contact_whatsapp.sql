-- A null WhatsApp override keeps existing ads on their own call number.
alter table public.ads
  add column contact_whatsapp text
    constraint ads_contact_whatsapp_format check (
      contact_whatsapp is null or (
        contact_whatsapp ~ '^[+][1-9][0-9]{7,14}$'
        and (contact_whatsapp not like '+94%' or contact_whatsapp ~ '^[+]94[1-9][0-9]{8}$')
      )
    );

comment on column public.ads.contact_whatsapp is
  'International WhatsApp number for this ad. NULL uses contact_phone.';
