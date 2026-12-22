import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ContactInput } from "@/lib/adContact";

type Props = {
  id: string;
  value: ContactInput;
  onChange: (contact: ContactInput) => void;
  requirePhone?: boolean;
};

export default function AdContactFields({ id, value, onChange, requirePhone = true }: Props) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={id}>Phone Number for Calls{requirePhone && " *"}</Label>
        <Input
          id={id} type="tel" inputMode="tel" autoComplete="tel"
          placeholder="e.g. 0771234567" value={value.phone}
          onChange={(e) => onChange({ ...value, phone: e.target.value })}
          required={requirePhone}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={id + "-whatsapp"}>WhatsApp Number (optional)</Label>
        <Input
          id={id + "-whatsapp"} type="tel" inputMode="tel" autoComplete="off"
          placeholder="Leave blank to use the call number" value={value.whatsapp}
          onChange={(e) => onChange({ ...value, whatsapp: e.target.value })}
        />
      </div>
    </>
  );
}
