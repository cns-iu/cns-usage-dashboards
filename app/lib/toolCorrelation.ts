import monthly from "../../public/data/hra/tool_visits_by_month.json";
import totals from "../../public/data/hra/total_tool_visits.json";
import metadata from "../../public/data/hra/data_metadata.json";

export const CORR_TOOLS = ["EUI", "FTU Explorer", "RUI", "CDE", "KG Explorer"] as const;
export type CorrTool = (typeof CORR_TOOLS)[number];

type MonthRow = { month_year: string } & Record<CorrTool, number>;

// Correlation window: Jan 2024 through the last complete month in the data.
const START_MONTH = "2024-01";
const lastMonth = metadata.last_date.slice(0, 7); // partial month — excluded
const rows = (monthly as MonthRow[]).filter((r) => r.month_year >= START_MONTH && r.month_year < lastMonth);

export const CORR_START = rows[0]?.month_year ?? START_MONTH;
export const CORR_END = rows[rows.length - 1]?.month_year ?? lastMonth;
export const KG_ZERO_MONTHS = rows.filter((r) => r["KG Explorer"] === 0).length;

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < n; i++) {
    cov += (a[i] - ma) * (b[i] - mb);
    va += (a[i] - ma) ** 2;
    vb += (b[i] - mb) ** 2;
  }
  return va && vb ? cov / Math.sqrt(va * vb) : 0;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const series = (t: CorrTool) => rows.map((r) => r[t]);

/** Symmetric Pearson matrix over CORR_TOOLS, rounded to 2 decimals. */
export const CORR_MATRIX: number[][] = CORR_TOOLS.map((a) =>
  CORR_TOOLS.map((b) => round2(pearson(series(a), series(b)))),
);

/** Unique tool pairs with r, strongest first. */
export const CORR_PAIRS: { source: CorrTool; target: CorrTool; r: number }[] = CORR_TOOLS.flatMap((a, i) =>
  CORR_TOOLS.slice(i + 1).map((b, k) => ({ source: a, target: b, r: CORR_MATRIX[i][i + 1 + k] })),
).sort((x, y) => y.r - x.r);

export const TOOL_TOTAL_VISITS: Record<string, number> = Object.fromEntries(
  (totals as { tool: string; visits: number }[]).map((t) => [t.tool, t.visits]),
);

/** Pearson r between two tools over only the months where KG Explorer has visits. */
export function kgActiveWindowCorr(other: CorrTool): number {
  const active = (monthly as MonthRow[]).filter((r) => r["KG Explorer"] > 0 && r.month_year < lastMonth);
  return round2(pearson(active.map((r) => r["KG Explorer"]), active.map((r) => r[other])));
}

const fmtMonth = (ym: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
export const CORR_RANGE_LABEL = `${fmtMonth(CORR_START)} – ${fmtMonth(CORR_END)}`;
export { fmtMonth };
