// Formatting helpers and colours shared by the MHU dashboard pages.
export { fmtCompact, fmtDay, pct, titleCase } from "../wpp/format";

export const ENV_COLORS: Record<string, string> = {
  Production: "#a855f7",
  "Netlify Preview": "#f472b6",
  "Local Dev": "#fbbf24",
  Unknown: "#71717a",
};

export const SECTION_COLORS: Record<string, string> = {
  "HRA API (apps.humanatlas.io)": "#6366f1",
  "3D Reference Organs": "#a855f7",
  "Web Component Code (JS/CSS/icons)": "#d946ef",
  "Widget Telemetry (/tr)": "#ec4899",
};

export const STATUS_COLORS: Record<string, string> = {
  "200": "#10b981",
  "204": "#34d399",
  "206": "#6ee7b7",
  "304": "#0ea5e9",
  "0": "#f59e0b",
};

/** "multiscalehuman.cookie-modal.actions.allow-all" → "cookie-modal.actions.allow-all" */
export function shortPath(path: string): string {
  if (path === "multiscalehuman") return "(page body)";
  return path.replace(/^multiscalehuman\./, "");
}
