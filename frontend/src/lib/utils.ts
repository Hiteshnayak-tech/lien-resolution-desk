import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Format integer paise as Indian-grouped rupees: 18500000 → "₹1,85,000". */
export function formatINR(paise: number | null | undefined, opts: { paise?: boolean } = {}): string {
  const value = Number(paise || 0);
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  const rupees = abs / 100;
  const showPaise = opts.paise ?? abs % 100 !== 0;
  const body = showPaise ? inr2.format(rupees) : inr0.format(Math.round(rupees));
  return `${sign}₹${body}`;
}

/** Compact Indian-format number without currency symbol, for axis/labels. */
export function formatNumberINR(rupees: number): string {
  return inr0.format(rupees);
}

/** Parse a user-entered rupee amount ("1,85,000" or "185000.50") into integer paise. */
export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, "").trim();
  if (!cleaned) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const paise = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  return Number.isSafeInteger(paise) ? paise : null;
}

/** Rupees (number) for an input field; no commas. */
export function paiseToInput(paise: number): string {
  return String(Math.round(paise / 100));
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_HI = ["जन॰", "फ़र॰", "मार्च", "अप्रैल", "मई", "जून", "जुल॰", "अग॰", "सित॰", "अक्तू॰", "नव॰", "दिस॰"];
const MONTHS_MR = ["जाने.", "फेब्रु.", "मार्च", "एप्रि.", "मे", "जून", "जुलै", "ऑग.", "सप्टें.", "ऑक्टो.", "नोव्हें.", "डिसें."];

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const iso = value.endsWith("Z") || /[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value: string | null | undefined, lang: "en" | "hi" | "mr" = "en"): string {
  const d = parseDate(value);
  if (!d) return "—";
  const months = lang === "hi" ? MONTHS_HI : lang === "mr" ? MONTHS_MR : MONTHS_EN;
  return `${String(d.getUTCDate()).padStart(2, "0")} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatDateLong(value: string | null | undefined): string {
  const d = parseDate(value);
  if (!d) return "—";
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `${weekdays[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS_EN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatDateTime(value: string | null | undefined): string {
  const d = parseDate(value);
  if (!d) return "—";
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return `${formatDate(value)} · ${time} UTC`;
}

export function formatTime(value: string | null | undefined): string {
  const d = parseDate(value);
  if (!d) return "—";
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** "2 days ago" / "in 3 days" / "4 hours ago" — short, plain-language relative time. */
export function relativeTime(value: string | null | undefined, now: Date = new Date()): string {
  const d = parseDate(value);
  if (!d) return "—";
  const diffMs = now.getTime() - d.getTime();
  const past = diffMs >= 0;
  const mins = Math.abs(diffMs) / 60000;
  let text: string;
  if (mins < 1) text = "just now";
  else if (mins < 60) text = `${Math.round(mins)} min`;
  else if (mins < 60 * 24) {
    const h = Math.round(mins / 60);
    text = `${h} hr`;
  } else if (mins < 60 * 24 * 14) {
    const days = Math.round(mins / (60 * 24));
    text = `${days} day${days === 1 ? "" : "s"}`;
  } else {
    return formatDate(value);
  }
  if (text === "just now") return text;
  return past ? `${text} ago` : `in ${text}`;
}

export function daysLabel(deadline: { days_remaining: number; status: string }): string {
  const d = deadline.days_remaining;
  if (deadline.status === "completed") return "Done";
  if (deadline.status === "overdue") {
    const n = Math.max(1, Math.abs(d));
    return `Overdue by ${n} day${n === 1 ? "" : "s"}`;
  }
  if (d <= 0) return "Due today";
  return d === 1 ? "Due tomorrow" : `Due in ${d} days`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function titleCase(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function shortHash(hash: string | null | undefined, length = 10): string {
  if (!hash) return "—";
  return hash.length > length + 2 ? `${hash.slice(0, length)}…` : hash;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Focus the first invalid field inside a container after a failed submit attempt. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
