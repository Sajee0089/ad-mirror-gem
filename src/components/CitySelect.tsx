import { useId } from "react";
import { citiesFor } from "@/lib/cities";

interface CitySelectProps {
  district: string;
  value: string;
  onChange: (city: string) => void;
  posting?: boolean;
}

export default function CitySelect({ district, value, onChange, posting }: CitySelectProps) {
  const id = useId();
  const cities = citiesFor(district);
  if (!cities.length) return null;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">
        {posting ? "City / Town (optional)" : "Filter by city"}
      </label>
      <select
        id={id}
        className="h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={value}
        onChange={event => onChange(event.target.value)}
      >
        <option value="">{posting ? "District only" : "All cities"}</option>
        {cities.map(city => <option key={city} value={city}>{city}</option>)}
      </select>
    </div>
  );
}
