// datetime-local has no timezone. Use the same Sri Lankan wall time on all
// admin devices, regardless of the operating system's regional settings.
const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function scheduleInput(iso: string | null): string {
  if (!iso) return "";
  const instant = new Date(iso);
  if (!Number.isFinite(instant.getTime())) return "";
  const p = Object.fromEntries(formatter.formatToParts(instant).map(({type, value}) => [type, value]));
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}

export function scheduleInstant(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const time = new Date(value + ":00+05:30");
  if (!Number.isFinite(time.getTime())) return null;
  const iso = time.toISOString();
  return scheduleInput(iso) === value ? iso : null;
}

export const scheduleDisplay = (iso: string) => formatter.format(new Date(iso)) + " (Sri Lanka time)";
