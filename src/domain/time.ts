/**
 * Timezone-independent time helpers. All timestamps are naive "YYYY-MM-DDTHH:mm" strings
 * interpreted as IST wall-clock time and handled internally as UTC milliseconds.
 */

export type Ts = string; // "YYYY-MM-DDTHH:mm"
export type DateStr = string; // "YYYY-MM-DD"

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export function parseTs(ts: Ts): number {
  const t = ts.length === 10 ? `${ts}T00:00` : ts;
  const ms = Date.parse(`${t}:00Z`);
  if (Number.isNaN(ms)) throw new Error(`Invalid timestamp: ${ts}`);
  return ms;
}

export function fmtTs(ms: number): Ts {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export const dateOf = (ts: Ts): DateStr => ts.slice(0, 10);
export const timeOf = (ts: Ts): string => ts.slice(11, 16);

export function addMinutes(ts: Ts, minutes: number): Ts {
  return fmtTs(parseTs(ts) + minutes * MIN);
}
export function addHours(ts: Ts, hours: number): Ts {
  return fmtTs(parseTs(ts) + hours * HOUR);
}
export function addDays(date: DateStr, days: number): DateStr {
  return dateOf(fmtTs(parseTs(date) + days * DAY));
}
export function dayDiff(a: DateStr, b: DateStr): number {
  return Math.round((parseTs(b) - parseTs(a)) / DAY);
}
/** 0 = Sunday ... 6 = Saturday */
export function dow(date: DateStr): number {
  return new Date(parseTs(date)).getUTCDay();
}
export function atTime(date: DateStr, hhmm: string): Ts {
  return `${date}T${hhmm}`;
}
export function isBefore(a: Ts, b: Ts): boolean {
  return parseTs(a) < parseTs(b);
}
export function isAfterOrEqual(a: Ts, b: Ts): boolean {
  return parseTs(a) >= parseTs(b);
}
export function hoursBetween(a: Ts, b: Ts): number {
  return (parseTs(b) - parseTs(a)) / HOUR;
}
export function minutesBetween(a: Ts, b: Ts): number {
  return (parseTs(b) - parseTs(a)) / MIN;
}

export const DOW_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const DOW_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function prettyDate(date: DateStr): string {
  const d = new Date(parseTs(date));
  return `${DOW_SHORT[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
export function prettyDayMonth(date: DateStr): string {
  const d = new Date(parseTs(date));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
export function prettyTime(ts: Ts): string {
  const [h, m] = timeOf(ts).split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${ap}`;
}
export function prettyTs(ts: Ts): string {
  return `${prettyDayMonth(dateOf(ts))}, ${prettyTime(ts)}`;
}
export function relativeDay(date: DateStr, today: DateStr): string {
  const diff = dayDiff(today, date);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return prettyDate(date);
}
export function countdown(from: Ts, to: Ts): string {
  const mins = Math.max(0, Math.round(minutesBetween(from, to)));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
