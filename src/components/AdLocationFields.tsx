import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CitySelect from "@/components/CitySelect";
import { districts } from "@/data/districts";
import type { AdArea } from "@/lib/cities";

interface Props {
  area: AdArea;
  onChange: (area: AdArea) => void;
  required?: boolean;
}

export default function AdLocationFields({ area, onChange, required }: Props) {
  const id = useId();
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={id}>Location / District{required && " *"}</Label>
        <Select value={area.district} onValueChange={district => onChange({ district, city: "" })}>
          <SelectTrigger id={id}>
            <SelectValue placeholder="Select your district" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Districts</SelectItem>
            {districts.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <CitySelect posting district={area.district} value={area.city}
        onChange={city => onChange({ ...area, city })} />
    </>
  );
}
