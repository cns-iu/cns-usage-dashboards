// Formatting helpers shared by the WPP dashboard pages.
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function fmtCompact(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return v.toLocaleString();
}

/** "2026-11" → "Nov 2026" */
export function fmtMonthLong(ym: string): string {
  const [y, m] = ym.split("-");
  return `${MONTHS[parseInt(m) - 1]} ${y}`;
}

/** "2026-10-20" → "20 Oct 2026" */
export function fmtDay(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${parseInt(d)} ${MONTHS[parseInt(m) - 1]} ${y}`;
}

export function pct(part: number, whole: number, digits = 1): string {
  return whole > 0 ? ((part / whole) * 100).toFixed(digits) : "0";
}

/** "cardiovascular-system" → "Cardiovascular System" */
export function titleCase(slug: string): string {
  return slug.split("-").map((w) => (w === "and" ? "and" : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}

export const SECTION_COLORS: Record<string, string> = {
  "Portal Pages": "#14b8a6",
  "Portal Assets": "#5eead4",
  "Portal Content (YAML/media)": "#0d9488",
  "KG Datasets": "#0ea5e9",
  "KG Digital Objects": "#6366f1",
  "KG Landing": "#38bdf8",
  "KG Other": "#7dd3fc",
  SPARQL: "#a855f7",
  "Data Products": "#f59e0b",
  "CDN Landing": "#fbbf24",
  "CDN Other": "#fcd34d",
  Telemetry: "#ec4899",
  "Scanner / Probe": "#78716c",
};

export const REFERRER_COLORS: Record<string, string> = {
  Direct: "#71717a",
  "Self (WPP)": "#14b8a6",
  "Dev / Preview": "#f43f5e",
  Google: "#3b82f6",
  "Other Search": "#60a5fa",
  Stanford: "#b91c1c",
  GitHub: "#a855f7",
  "CNS / IU / HRA": "#f59e0b",
  "AI Assistants": "#10b981",
  Other: "#a1a1aa",
};
