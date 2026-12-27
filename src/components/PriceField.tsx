import { parsePrice } from "@/lib/listing";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { value: string; onChange: (value: string) => void };

export default function PriceField({ value, onChange }: Props) {
  const invalid = value !== "" && parsePrice(value) === null;
  return (
    <div className="space-y-2">
      <Label htmlFor="price-lkr">Price (LKR) *</Label>
      <Input id="price-lkr" name="price_lkr" inputMode="decimal" required
        value={value} aria-invalid={invalid} aria-describedby={invalid ? "price-error" : undefined}
        onChange={e => {
          const next = e.target.value;
          e.target.setCustomValidity(next && parsePrice(next) === null ? "Enter a positive LKR amount with up to two decimal places." : "");
          onChange(next);
        }}
        placeholder="e.g. 1500"
        pattern="[0-9]{1,9}([.][0-9]{1,2})?"
        title="Enter a positive price in rupees with up to two decimal places" />
      {invalid && (
        <p id="price-error" className="text-sm text-destructive" role="alert">
          Enter LKR 0.01 to 999,999,999.99 without commas. Use up to two decimal places.
        </p>
      )}
    </div>
  );
}
