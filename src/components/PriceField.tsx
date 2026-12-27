import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { value: string; onChange: (value: string) => void };

export default function PriceField({ value, onChange }: Props) {
  return (
    <div className="space-y-2">
      <Label htmlFor="price-lkr">Price (LKR) *</Label>
      <Input id="price-lkr" name="price_lkr" inputMode="decimal" required
        value={value} onChange={e => onChange(e.target.value)}
        placeholder="e.g. 1500" maxLength={12}
        pattern="[0-9]{1,9}([.][0-9]{1,2})?"
        title="Enter a positive price in rupees with up to two decimal places" />
    </div>
  );
}
