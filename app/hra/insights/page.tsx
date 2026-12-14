import StatCard from "../../components/StatCard";
import SessionDepthChart from "../../components/charts/SessionDepthChart";

import totalToolVisits from "../../../public/data/hra/total_tool_visits.json";
import referrers from "../../../public/data/hra/referrers.json";
import kgErrorRateData from "../../../public/data/hra/kg_error_rate.json";
import toolReturnRateData from "../../../public/data/hra/tool_return_rate.json";
import crossToolSessions from "../../../public/data/hra/cross_tool_sessions.json";
import opacityData from "../../../public/data/hra/opacity_interactions.json";
import cdeWorkflowData from "../../../public/data/hra/cde_workflow.json";
import spatialSearch from "../../../public/data/hra/spatial_search.json";
import geoData from "../../../public/data/hra/geo_distribution.json";
import sessionDepth from "../../../public/data/hra/session_depth.json";
import navClicks from "../../../public/data/hra/nav_clicks.json";
import monthlyData from "../../../public/data/hra/tool_visits_by_month.json";
import errorBreakdown from "../../../public/data/hra/error_breakdown.json";
import topPathsByEvent from "../../../public/data/hra/top_paths_by_event.json";
import topUiPaths from "../../../public/data/hra/top_ui_paths.json";
import dataMetadata from "../../../public/data/hra/data_metadata.json";

import { HcMark } from "../../components/Hc";
import {
  SpikeComparisonChart,
  AprilCoSpikeChart,
  SeasonalPatternChart,
  KGTrajectoryChart,
} from "../../components/charts/InsightEventCharts";
import {
  KeyboardAsymmetryChart,
  ReferrerEcosystemChart,
  NavClicksChart,
} from "../../components/charts/InsightFeatureCharts";

// ── Derived values (re-computed at build from JSON, safe to add new parquet runs) ──────────────
type MonthRow = { month_year: string; EUI: number; RUI: number; CDE: number; "FTU Explorer": number; "KG Explorer": number };
const monthly = monthlyData as MonthRow[];
const monthCount = monthly.length;
function fmtMY(ym: string) {
  const [y, m] = ym.split("-");
  const names = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${names[parseInt(m) - 1]} '${y.slice(2)}`;
}
const dataRange = monthCount > 0 ? `${fmtMY(monthly[0].month_year)} – ${fmtMY(monthly[monthly.length - 1].month_year)}` : "";
// Last month whose data is complete (the final month is partial unless last_date is its last day)
const lastDate = new Date(`${dataMetadata.last_date}T00:00:00Z`);
const lastMonthPartial = new Date(lastDate.getTime() + 86_400_000).getUTCDate() !== 1;
const lastCompleteMonth = monthly.length > 0
  ? (lastMonthPartial ? monthly[monthly.length - 2] : monthly[monthly.length - 1])?.month_year ?? ""
  : "";

// ID 4: October seasonal pattern
const monthTot = (r: MonthRow) => r.EUI + r.RUI + r.CDE + r["FTU Explorer"] + r["KG Explorer"];
const octMonths = monthly.filter(d => d.month_year.endsWith("-10"));
const octAvg = octMonths.length ? Math.round(octMonths.reduce((s, d) => s + monthTot(d), 0) / octMonths.length) : 0;
const peakOctRow = octMonths.reduce((mx, d) => monthTot(d) > monthTot(mx) ? d : mx, octMonths[0]);
const peakOctTotal = peakOctRow ? monthTot(peakOctRow) : 0;
const peakOctYear = peakOctRow?.month_year?.slice(0, 4) ?? "";
const mayMonths = monthly.filter(d => d.month_year.endsWith("-05"));
const mayAvg = mayMonths.length ? Math.round(mayMonths.reduce((s, d) => s + monthTot(d), 0) / mayMonths.length) : 0;

// ID 8: Opacity usage
const opacityTotal = opacityData.reduce((s, d) => s + d.count, 0);
const ruiVisitsN = (totalToolVisits as { tool: string; visits: number }[]).find(d => d.tool === "RUI")?.visits ?? 1;
const opacityRate = ((opacityTotal / ruiVisitsN) * 100).toFixed(1);
const topOpacity = [...opacityData].sort((a, b) => b.count - a.count)[0];

// IDs 9 & 12: CDE workflow
const cdeUploadsN = cdeWorkflowData.find(d => d.path.includes("file-upload.upload"))?.count ?? 0;
const cdeVizN = cdeWorkflowData.find(d => d.path.includes("visualize-data.submit"))?.count ?? 0;
const cdeLandingN = cdeWorkflowData.find(d => d.path.includes("landing-page") && d.path.includes("create-a-visualization"))?.count ?? 0;
const cdeCompPct = cdeUploadsN > 0 ? Math.round((cdeVizN / cdeUploadsN) * 100) : 0;
const cdeBypassPct = cdeUploadsN > 0 ? Math.round(((cdeUploadsN - cdeLandingN) / cdeUploadsN) * 100) : 0;

// ID 11: Spatial search
const spatialBtnN = (spatialSearch as { path: string; count: number }[]).find(d => d.path === "eui.body-ui.spatial-search-button")?.count ?? 0;
const spatialSceneN = (spatialSearch as { path: string; count: number }[]).find(d => d.path === "eui.body-ui.spatial-search.scene")?.count ?? 0;
const spatialContN = (spatialSearch as { path: string; count: number }[]).find(d => d.path.includes("continue"))?.count ?? 0;
const spatialRatioN = spatialBtnN > 0 ? (spatialSceneN / spatialBtnN).toFixed(1) : "?";
const spatialContRate = spatialBtnN > 0 ? Math.round((spatialContN / spatialBtnN) * 100) : 0;

// ID 10: RUI keyboard navigation
const ruiKeyboardRows = ((topPathsByEvent as { keyboard?: { path: string; count: number }[] }).keyboard ?? [])
  .filter((d) => d.path.startsWith("rui.stage-content.directional-controls.keyboard."));
const ruiKeyCount = (key: string) =>
  ruiKeyboardRows
    .filter((d) => d.path.toLowerCase().endsWith(`.${key.toLowerCase()}`))
    .reduce((sum, d) => sum + d.count, 0);
const ruiA = ruiKeyCount("a");
const ruiD = ruiKeyCount("d");
const ruiW = ruiKeyCount("w");
const ruiS = ruiKeyCount("s");
const ruiQ = ruiKeyCount("q");
const ruiE = ruiKeyCount("e");
const ruiKeyTotal = ruiA + ruiD + ruiW + ruiS + ruiQ + ruiE;
const ruiKeyPct = (n: number) => (ruiKeyTotal > 0 ? `${((n / ruiKeyTotal) * 100).toFixed(1)}%` : "0.0%");

// IDs 15 & 16: Geography
const APAC = new Set(["CN","HK","SG","JP","KR","TW","AU","IN","NZ","TH","MY","PH","ID","VN","MM","KH","MN","LK","NP","BD","PK"]);
const geoArr = geoData as { c_country: string; visits: number }[];
const geoTotVisits = geoArr.reduce((s, d) => s + d.visits, 0);
const apacVisits = geoArr.filter(d => APAC.has(d.c_country)).reduce((s, d) => s + d.visits, 0);
const apacPct = ((apacVisits / geoTotVisits) * 100).toFixed(1);
const geoSorted = [...geoArr].sort((a, b) => b.visits - a.visits);
const hkRank = geoSorted.findIndex(d => d.c_country === "HK") + 1;
const sgRank = geoSorted.findIndex(d => d.c_country === "SG") + 1;
const ecVisits = geoArr.find(d => d.c_country === "EC")?.visits ?? 0;
const bgVisits = geoArr.find(d => d.c_country === "BG")?.visits ?? 0;
const scVisits = geoArr.find(d => d.c_country === "SC")?.visits ?? 0;
const ecRank = geoSorted.findIndex(d => d.c_country === "EC") + 1;

// ID 17: Errors by source
const errSrc = (errorBreakdown as { by_source: { tool: string; errors: number }[] }).by_source;
const totalSrcErrors = errSrc.reduce((s, d) => s + d.errors, 0);
const errMsgs = (errorBreakdown as { by_message: { message: string; errors: number }[] }).by_message;
const sumMsgs = (needle: string) => errMsgs.filter(d => d.message.includes(needle)).reduce((s, d) => s + d.errors, 0);
const kgIconErrors   = sumMsgs("cdn.humanatlas.io/ui/kg-explorer");
const euiNullErrors  = sumMsgs("Cannot read properties of null (reading '0')");
const techApiErrors  = sumMsgs("technology-names");
const kgIconPct      = totalSrcErrors > 0 ? Math.round((kgIconErrors / totalSrcErrors) * 100) : 0;

// ID 5: KG Explorer trajectory (derived from monthly data)
const kgMonths = monthly.filter(d => d["KG Explorer"] > 0);
const kgPeakRow = kgMonths.reduce((mx, d) => d["KG Explorer"] > mx["KG Explorer"] ? d : mx, kgMonths[0]);
const kgPeakVisits = kgPeakRow?.["KG Explorer"] ?? 0;
const kgPeakMonthLabel = kgPeakRow ? fmtMY(kgPeakRow.month_year) : "";
const kgLatestRow = monthly.find(d => d.month_year === lastCompleteMonth) ?? monthly[monthly.length - 1];
const kgLatestVisits = kgLatestRow?.["KG Explorer"] ?? 0;
const kgLatestMonthLabel = kgLatestRow ? fmtMY(kgLatestRow.month_year) : "";
const kgDeclinePct = kgPeakVisits > 0 ? Math.round(((kgLatestVisits - kgPeakVisits) / kgPeakVisits) * 100) : 0;
const kgSincePeak = monthly.filter(d => d.month_year >= (kgPeakRow?.month_year ?? "") && d.month_year <= lastCompleteMonth).map(d => d["KG Explorer"]);
const kgMinSincePeak = kgSincePeak.length ? Math.min(...kgSincePeak) : 0;

// ID 18: External referrers (derived from referrers.json)
type ReferrerRow = { name: string; value: number };
const refArr = referrers as ReferrerRow[];
const gtexReqs = refArr.find(d => d.name === "GTEx Portal")?.value ?? 0;
const hubmapReqs = refArr.find(d => d.name === "HubMAP")?.value ?? 0;
const sennetReqs = refArr.find(d => d.name === "SenNet")?.value ?? 0;
const ebiReqs = refArr.find(d => d.name === "EBI")?.value ?? 0;
function fmtM(n: number) { return n >= 1_000_000 ? `${(n/1_000_000).toFixed(2)}M` : `${(n/1000).toFixed(0)}K`; }

// ID 13: Portal nav interactions (derived from topPathsByEvent click, humanatlas.* paths)
const portalNavClicks = ((topPathsByEvent as Record<string, {path: string; count: number}[]>).click ?? [])
  .filter(d => d.path.startsWith("humanatlas."))
  .reduce((s, d) => s + d.count, 0);
const appsNavClicks = ((topPathsByEvent as Record<string, {path: string; count: number}[]>).click ?? [])
  .find(d => d.path === "humanatlas.header.navigation.applications")?.count ?? 0;
const trainingNavClicks = ((topPathsByEvent as Record<string, {path: string; count: number}[]>).click ?? [])
  .find(d => d.path === "humanatlas.header.navigation.training")?.count ?? 0;

// IDs 21-23: New insights from Feb 2026 parquet
type KgErrRow2 = { month_year: string; visits: number; errors: number; rate: number };
const kgErrArr2 = (kgErrorRateData as KgErrRow2[]).filter((d) => d.visits > 0);
const kgPeakErrEntry2 = kgErrArr2.reduce((mx, d) => d.rate > mx.rate ? d : mx, kgErrArr2[0] ?? { rate: 0, month_year: "" });
const kgLaunchRateI = kgPeakErrEntry2?.rate ?? 0;
const kgErrComplete2 = kgErrArr2.filter((d) => d.month_year <= lastCompleteMonth);
const kgCurrEntryI  = kgErrComplete2[kgErrComplete2.length - 1];
const kgCurrRateI   = kgCurrEntryI?.rate ?? 0;
const kgLowEntryI   = kgErrComplete2.filter((d) => d.rate > 0).reduce((mn, d) => d.rate < mn.rate ? d : mn, kgErrComplete2.find((d) => d.rate > 0) ?? { rate: 0, month_year: "" });
const kgLowRateI    = kgLowEntryI?.rate ?? 0;
const kgLowMonthI   = kgLowEntryI?.month_year ? fmtMY(kgLowEntryI.month_year) : "";
const kgLaunchMonthI = kgPeakErrEntry2?.month_year ? fmtMY(kgPeakErrEntry2.month_year) : "";
const kgCurrMonthI   = kgCurrEntryI ? fmtMY(kgCurrEntryI.month_year) : "";

type RetRow2 = { month_year: string; tool: string; return_pct: number };
const retArr2 = toolReturnRateData as RetRow2[];
const latestRetMonthI = retArr2.some((d) => d.month_year === lastCompleteMonth)
  ? lastCompleteMonth
  : retArr2.length > 0 ? retArr2[retArr2.length - 1].month_year : "";
const latestRetsI = retArr2.filter((d) => d.month_year === latestRetMonthI);
const ruiRetI = latestRetsI.find((d) => d.tool === "RUI")?.return_pct ?? 0;
const euiRetI = latestRetsI.find((d) => d.tool === "EUI")?.return_pct ?? 0;
const kgRetI  = latestRetsI.find((d) => d.tool === "KG Explorer")?.return_pct ?? 0;

type CtRow2 = { combo_label: string; count: number; tools: string[] };
const ctArr2 = crossToolSessions as CtRow2[];
const topComboI = ctArr2[0];
const multiTotalI = ctArr2.reduce((s, d) => s + d.count, 0);

// ID 7: Non-KG H1/H2 2025 averages (derived from monthly data)
const nonKgMonthly = monthly.map(d => ({ month_year: d.month_year, visits: d.EUI + d.RUI + d.CDE + d["FTU Explorer"] }));
const nonKgH1 = nonKgMonthly.filter(d => d.month_year >= "2025-01" && d.month_year <= "2025-06");
const nonKgH2 = nonKgMonthly.filter(d => d.month_year >= "2025-07" && d.month_year <= "2025-12");
const nonKgH1Avg = nonKgH1.length ? Math.round(nonKgH1.reduce((s, d) => s + d.visits, 0) / nonKgH1.length) : 0;
const nonKgH2Avg = nonKgH2.length ? Math.round(nonKgH2.reduce((s, d) => s + d.visits, 0) / nonKgH2.length) : 0;
const nonKgDropPct = nonKgH1Avg > 0 ? Math.round(((nonKgH1Avg - nonKgH2Avg) / nonKgH1Avg) * 100) : 0;
const nonKgSince = nonKgMonthly.filter(d => d.month_year >= "2026-01" && d.month_year <= lastCompleteMonth);
const nonKgSinceAvg = nonKgSince.length ? Math.round(nonKgSince.reduce((s, d) => s + d.visits, 0) / nonKgSince.length) : 0;
const nonKgSinceLabel = nonKgSince.length ? `${fmtMY(nonKgSince[0].month_year)}–${fmtMY(nonKgSince[nonKgSince.length - 1].month_year)}` : "";

// ID 14: Bar graph interactions (derived from top_ui_paths.json)
type UiPathRow = { path: string; count: number };
const uiPathArr = topUiPaths as UiPathRow[];
const barGraphRow = uiPathArr.find(d => d.path === "hra-pop-visualizer.bar-graph");
const barGraphCount = barGraphRow?.count ?? 0;
const barGraphRank = barGraphRow ? uiPathArr.indexOf(barGraphRow) + 1 : 0;
const otherFtuInTop20 = uiPathArr.slice(0, 20).filter(d => d.path.startsWith("hra-pop-visualizer.") && d.path !== "hra-pop-visualizer.bar-graph").length;

// ID 19: Nav clicks
const navArr = navClicks as { label: string; count: number }[];
const dataClicks = navArr.find(d => d.label === "Data")?.count ?? 0;
const appsClicks = navArr.find(d => d.label === "Apps")?.count ?? 0;
const devClicks = navArr.find(d => d.label === "Development")?.count ?? 0;
const totalNavClicks = navArr.reduce((s, d) => s + d.count, 0);
const dataPct = Math.round((dataClicks / totalNavClicks) * 100);
const appsPct = Math.round((appsClicks / totalNavClicks) * 100);
const devPct = Math.round((devClicks / totalNavClicks) * 100);
const dataToAppsRatio = appsClicks > 0 ? (dataClicks / appsClicks).toFixed(1) : "?";

// ID 20: Session depth
const sesArr = sessionDepth as { depth: string; sessions: number }[];
const totalSessions = sesArr.reduce((s, d) => s + d.sessions, 0);
const singleBounce = sesArr.find(d => d.depth === "1")?.sessions ?? 0;
const deep11 = sesArr.filter(d => d.depth === "11–20" || d.depth === "20+").reduce((s, d) => s + d.sessions, 0);
const deep20 = sesArr.find(d => d.depth === "20+")?.sessions ?? 0;
const bouncePct = Math.round((singleBounce / totalSessions) * 100);
const deep11Pct = Math.round((deep11 / totalSessions) * 100);
const deep20Pct = Math.round((deep20 / totalSessions) * 100);

// ── Insight data type ─────────────────────────────────────────────────────────
// hc: true means the value is hardcoded (historical observation, not derived from JSON).
// These will render with an amber * marker. Find all with: grep -r "hc: true" app/

// Compact charts for bento cards
const INSIGHT_CHARTS: Record<number, React.ReactNode> = {
  1:  <SpikeComparisonChart compact />,
  3:  <AprilCoSpikeChart compact />,
  4:  <SeasonalPatternChart compact />,
  5:  <KGTrajectoryChart compact />,
  10: <KeyboardAsymmetryChart compact topPathsByEvent={topPathsByEvent as Record<string, { path: string; count: number }[]>} />,
  18: <ReferrerEcosystemChart compact referrersData={referrers as { name: string; value: number }[]} />,
  19: <NavClicksChart compact navClicksData={navClicks as { label: string; count: number }[]} />,
  20: <SessionDepthChart compact data={sessionDepth as { depth: string; sessions: number }[]} />,
};

const SECTION_GROUPS = [
  { name: "Events & Traffic Spikes",  ids: [1, 2, 3, 4]           },
  { name: "Tool Trajectories",        ids: [5, 6, 7]               },
  { name: "Quality & Retention",      ids: [21, 22, 23]            },
  { name: "Feature Insights",         ids: [8, 9, 11, 10, 17, 12] },
  { name: "Portal & Ecosystem",       ids: [18, 13, 19, 14]        },
  { name: "Traffic & Geography",      ids: [20, 15, 16]            },
];

const insights = [
  // ── EVENTS & TRAFFIC SPIKES ───────────────────────────────────────────────
  {
    id: 1,
    color: "border-l-red-500",
    dot: "bg-red-500",
    tag: "Spike",
    title: "An unidentified event drove a 4,075% EUI surge in March 2024",
    metric: "171 → 7,140 visits in one month · Probably an internal HuBMAP/HRA training session",
    implication:
      "No public record found for this event. Likely an internal HuBMAP/HRA training or course module. Reach out to the HRA team for records of any workshops or courses in March 2024.",
    data: [
      { label: "EUI spike",         value: "+4,075%",  hc: true },
      { label: "FTU Explorer spike", value: "+5,673%", hc: true },
      { label: "RUI spike",         value: "+1,564%",  hc: true },
    ],
  },
  {
    id: 2,
    color: "border-l-amber-500",
    dot: "bg-amber-500",
    tag: "Spike",
    title: "October 2024 triple-tool spike was eerily symmetric",
    metric: "CDE=1,218 · EUI=1,254 · RUI=1,253 · Probably: 'HRA: Powers of Ten' Workshop",
    implication:
      "Probably the 'HRA: Powers of Ten' JumpStart workshop (Andreas Bueckle, IU CNS, NIH HuBMAP JumpStart Fellowship 2024–25). Lean into this by building a unified 'HRA Demo Mode' or guided multi-tool walkthrough that an instructor can run in one session.",
    data: [
      { label: "CDE visits",  value: "1,218", hc: true },
      { label: "EUI visits",  value: "1,254", hc: true },
      { label: "RUI visits",  value: "1,253", hc: true },
    ],
  },
  {
    id: 3,
    color: "border-l-emerald-500",
    dot: "bg-emerald-500",
    tag: "New Event Found",
    title: "April 2025: A CDE + FTU Explorer co-spike we weren't tracking",
    metric: "CDE +156% · FTU +471% · Probably: HuBMAP working group or HRA release training",
    implication:
      "Probably an HRA working group session or training around a new HRA release. There are at least 3 distinct recurring event types — each warrants its own outreach strategy.",
    data: [
      { label: "CDE Apr 2025",          value: "176 → 451 (+156%)", hc: true },
      { label: "FTU Apr 2025",          value: "104 → 594 (+471%)", hc: true },
      { label: "EUI Apr 2025 (flat)",   value: "228 → 240 (+5%)",   hc: true },
    ],
  },
  {
    id: 4,
    color: "border-l-orange-500",
    dot: "bg-orange-500",
    tag: "Academic Pattern",
    title: "October is a recurring academic-year traffic peak",
    metric: `Oct avg: ${octAvg.toLocaleString()} visits · Oct ${peakOctYear}: ${peakOctTotal.toLocaleString()} (highest October)`,
    implication:
      "Plan major feature releases and outreach campaigns for September so they're polished before the October peak. October drew ~2.5× the yearly monthly average in 2024–25; in 2026 KG Explorer volume outweighs it, but October was still the busiest month for EUI, RUI, CDE and FTU combined.",
    data: [
      { label: "Oct avg (all years)",              value: `${octAvg.toLocaleString()} visits`         },
      { label: `Oct ${peakOctYear} (highest Oct)`,   value: `${peakOctTotal.toLocaleString()} visits` },
      { label: "May avg (summer lull)",            value: `${mayAvg.toLocaleString()} visits`         },
    ],
  },

  // ── TOOL TRAJECTORIES ─────────────────────────────────────────────────────
  {
    id: 5,
    color: "border-l-rose-500",
    dot: "bg-rose-500",
    tag: "Growth Story",
    title: "KG Explorer launched and immediately dominated — and remains by far the most-used tool",
    metric: `Peak ${kgPeakVisits.toLocaleString()} in ${kgPeakMonthLabel} → ${kgLatestVisits.toLocaleString()} in ${kgLatestMonthLabel} (${kgDeclinePct}%)`,
    implication:
      `Monthly traffic has been volatile since the peak (low of ${kgMinSincePeak.toLocaleString()}) but has not trended down. Monitor monthly numbers closely; if visits stay well below peak, investigate whether users are hitting friction points.`,
    data: [
      { label: `${kgPeakMonthLabel} peak`,    value: `${kgPeakVisits.toLocaleString()} visits`       },
      { label: `${kgLatestMonthLabel}`,       value: `${kgLatestVisits.toLocaleString()} (${kgDeclinePct}%)` },
      { label: "Growth at launch",            value: "+90% MoM", hc: true                             },
    ],
  },
  {
    id: 6,
    color: "border-l-blue-500",
    dot: "bg-blue-500",
    tag: "Lasting Impact",
    title: "The March 2024 event permanently lifted EUI's baseline",
    metric: "Pre-event avg: 132/mo → Post-event avg: 209/mo (+58%)",
    implication:
      "Events are one of the highest-ROI growth strategies for HRA tools. Each major event leaves a lasting baseline increase. Doubling event frequency could compound baseline growth significantly.",
    data: [
      { label: "Pre-event baseline",  value: "132 visits/mo",       hc: true },
      { label: "Post-event baseline", value: "209 visits/mo",       hc: true },
      { label: "Permanent lift",      value: "+58% (+77 users/mo)", hc: true },
    ],
  },
  {
    id: 7,
    color: "border-l-zinc-400",
    dot: "bg-zinc-400",
    tag: "Concerning Trend",
    title: `Non-KG tools declined ${nonKgDropPct}% from H1 to H2 2025`,
    metric: `~${nonKgH2Avg.toLocaleString()} visits/mo in H2 (ex-KG), down from ~${nonKgH1Avg.toLocaleString()} in H1 (-${nonKgDropPct}%)`,
    implication:
      `Non-KG traffic has since rebounded to ~${nonKgSinceAvg.toLocaleString()} visits/mo (${nonKgSinceLabel}) while KG Explorer kept growing, so the 2025 dip does not look like cannibalization. Cross-linking between tools could still keep users in the HRA ecosystem rather than leaving after one tool.`,
    data: [
      { label: "Non-KG H1 2025 avg",         value: `~${nonKgH1Avg.toLocaleString()} visits/mo` },
      { label: "Non-KG H2 2025 avg",         value: `~${nonKgH2Avg.toLocaleString()} visits/mo` },
      { label: "EUI 2025 vs 2024 (ex-spike)", value: "−16%",          hc: true },
    ],
  },

  // ── FEATURE INSIGHTS ──────────────────────────────────────────────────────
  {
    id: 8,
    color: "border-l-violet-500",
    dot: "bg-violet-500",
    tag: "Hidden Feature",
    title: "RUI opacity controls are nearly invisible to users",
    metric: `${opacityTotal} total opacity toggles across ${ruiVisitsN.toLocaleString()} RUI visits (${opacityRate}%)`,
    implication:
      "Surface opacity controls with an onboarding tooltip on first RUI load. A simple 'Tip: You can toggle organ visibility' prompt could dramatically increase this metric.",
    data: [
      { label: "Total opacity toggles", value: opacityTotal.toString()                    },
      { label: "Usage rate",           value: `${opacityRate}% of RUI visits`            },
      { label: "Most-used toggle",     value: `All Structures (${topOpacity?.count ?? 0}×)` },
    ],
  },
  {
    id: 9,
    color: "border-l-amber-400",
    dot: "bg-amber-400",
    tag: "Instrumentation Gap",
    title: "CDE export/download usage cannot be measured yet",
    metric: `${cdeVizN} visualizations created · download events not yet tracked in app`,
    implication:
      "Add an explicit CDE download/export analytics event first. After instrumentation is in place, audit the post-visualization screen and add a more prominent CTA if measured usage remains low.",
    data: [
      { label: "Visualizations submitted", value: cdeVizN.toString()                         },
      { label: "Download tracking",        value: "Not yet tracked in app"                  },
      { label: "Completion rate",          value: `${cdeCompPct}% of uploads`               },
    ],
  },
  {
    id: 11,
    color: "border-l-emerald-400",
    dot: "bg-emerald-400",
    tag: "High Engagement",
    title: "EUI spatial search users are deeply engaged once inside",
    metric: `${spatialSceneN} scene navigation events vs ${spatialBtnN} button clicks (${spatialRatioN}×)`,
    implication:
      `The spatial search onboarding has a ${spatialContRate}% continuation rate. Simplifying organ selection or adding 'Quick Search' presets for common organs (kidney, heart) could significantly increase completion.`,
    data: [
      { label: "Button clicks",           value: spatialBtnN.toString()                            },
      { label: "Scene navigation events", value: `${spatialSceneN} (${spatialRatioN}×)`           },
      { label: "Continue to search",      value: `${spatialContN} (${spatialContRate}% of clicks)` },
    ],
  },
  {
    id: 10,
    color: "border-l-violet-400",
    dot: "bg-violet-400",
    tag: "Navigation Pattern",
    title: "RUI users move left more than right",
    metric: `A key: ${ruiA.toLocaleString()} uses · D key: ${ruiD.toLocaleString()} uses`,
    implication:
      "Lateral movement is asymmetric (left over right), while both vertical (W/S) and depth (Q/E) controls are active. Consider a visible movement guide or smart-snap features to reduce navigation friction.",
    data: [
      { label: "A key (move left)",    value: `${ruiA.toLocaleString()} (${ruiKeyPct(ruiA)})`             },
      { label: "D key (move right)",   value: `${ruiD.toLocaleString()} (${ruiKeyPct(ruiD)})`             },
      { label: "W+S (up/down)",        value: `${(ruiW + ruiS).toLocaleString()} (${ruiKeyPct(ruiW + ruiS)})` },
    ],
  },
  {
    id: 17,
    color: "border-l-red-400",
    dot: "bg-red-400",
    tag: "Quality Issue",
    title: `The largest error source (${kgIconPct}%) isn't a bug — KG Explorer icon loads failing on users' networks`,
    metric: `${kgIconErrors.toLocaleString()} of ${totalSrcErrors.toLocaleString()} errors are status-0 icon loads; the icons serve normally from the CDN`,
    implication:
      "Icon failures cluster in a few hundred sessions where every icon fails at once (offline, firewalls, extensions), so there is nothing to repair on the CDN. The fixable bugs are smaller: (1) Patch API CORS on the technology-names endpoint. (2) Add a null guard in EUI's getLastPickedObject before index [0]. (The Oct 2026 FTU embed 404s at cns-iu.github.io/panel5 were fixed Nov 4.)",
    data: [
      { label: "Icon loads failed (network)",   value: `${kgIconErrors.toLocaleString()} errors`   },
      { label: "technology-names CORS",         value: `${techApiErrors.toLocaleString()} errors`  },
      { label: "EUI empty-selection crash",     value: `${euiNullErrors.toLocaleString()} errors`  },
    ],
  },
  {
    id: 12,
    color: "border-l-fuchsia-500",
    dot: "bg-fuchsia-500",
    tag: "UX Insight",
    title: `${cdeBypassPct}% of CDE users skip the landing page entirely`,
    metric: `${cdeUploadsN - cdeLandingN} of ${cdeUploadsN} uploads bypassed the landing CTA`,
    implication:
      "The upload page itself needs to be fully self-explanatory. Add in-page guidance, accepted file format info, and a quick-start template directly on the upload screen.",
    data: [
      { label: "Landing CTA clicks",    value: cdeLandingN.toString()              },
      { label: "Total uploads",         value: cdeUploadsN.toString()              },
      { label: "Direct-to-upload rate", value: `${cdeBypassPct}% bypassed landing` },
    ],
  },

  // ── PORTAL & ECOSYSTEM ────────────────────────────────────────────────────
  {
    id: 18,
    color: "border-l-teal-500",
    dot: "bg-teal-500",
    tag: "External Integration",
    title: `GTEx Portal is HRA's largest external API consumer — ${fmtM(gtexReqs)} requests`,
    metric: `GTEx ${fmtM(gtexReqs)} · HubMAP ${fmtM(hubmapReqs)} · SenNet ${fmtM(sennetReqs)} · EBI ${fmtM(ebiReqs)}`,
    implication:
      "HRA is foundational API infrastructure for at least 4 major genomics platforms. Any breaking API changes need careful deprecation periods and partner notifications.",
    data: [
      { label: "GTEx Portal",    value: `${fmtM(gtexReqs)} API requests` },
      { label: "HubMAP",        value: `${fmtM(hubmapReqs)} API requests` },
      { label: "EBI + SenNet",  value: `${fmtM(ebiReqs + sennetReqs)} combined` },
    ],
  },
  {
    id: 13,
    color: "border-l-sky-500",
    dot: "bg-sky-500",
    tag: "Discovery Path",
    title: "The HRA portal is the primary tool discovery mechanism",
    metric: `${portalNavClicks.toLocaleString()} portal navigation interactions in tracked UI elements`,
    implication:
      `The portal's 'Applications' navigation link (${appsNavClicks.toLocaleString()} interactions) is a critical funnel point. Ensure the tool listing page loads fast and is updated immediately when new tools launch.`,
    data: [
      { label: "Portal nav interactions", value: portalNavClicks.toLocaleString()  },
      { label: "Applications link",       value: `${appsNavClicks.toLocaleString()} clicks`  },
      { label: "Training link",           value: `${trainingNavClicks.toLocaleString()} clicks` },
    ],
  },
  {
    id: 19,
    color: "border-l-sky-400",
    dot: "bg-sky-400",
    tag: "Discovery Path",
    title: `Users browse 'Data' ${dataToAppsRatio}× more than 'Apps' — data drives tool discovery`,
    metric: `Data: ${dataClicks} clicks · Apps: ${appsClicks} · Development: ${devClicks}`,
    implication:
      "Embed tool launch points directly within data browsing pages. 'Explore this dataset in EUI' CTAs placed on data pages capture users already in research mode.",
    data: [
      { label: "'Data' nav clicks",        value: `${dataClicks} (${dataPct}%)` },
      { label: "'Apps' nav clicks",        value: `${appsClicks} (${appsPct}%)` },
      { label: "'Development' nav clicks", value: `${devClicks} (${devPct}%)`   },
    ],
  },
  {
    id: 14,
    color: "border-l-teal-400",
    dot: "bg-teal-400",
    tag: "Feature Champion",
    title: "FTU Explorer's entire value is in one element",
    metric: `${barGraphCount.toLocaleString()} bar graph interactions from a single UI element`,
    implication:
      "FTU Explorer has a very focused use case. Double down on the bar graph: add filtering, export, and comparison features. Consider it as a standalone embeddable widget.",
    data: [
      { label: "Bar graph interactions",       value: barGraphCount.toLocaleString() },
      { label: "Rank among all elements",      value: `#${barGraphRank} overall` },
      { label: "Other FTU elements in top 20", value: otherFtuInTop20 === 0 ? "None" : `${otherFtuInTop20}` },
    ],
  },

  // ── QUALITY & RETENTION (new Feb 2026) ────────────────────────────────────
  {
    id: 21,
    color: "border-l-amber-500",
    dot: "bg-amber-500",
    tag: "Quality Regression",
    title: `KG Explorer error rate is back up to ${kgCurrRateI} errors/100 visits after a ${kgLowMonthI} low`,
    metric: `${kgLaunchRateI} at launch (${kgLaunchMonthI}) → ${kgLowRateI} in ${kgLowMonthI} → ${kgCurrRateI} in ${kgCurrMonthI}`,
    implication:
      "Most KG Explorer errors are icon loads failing on a few hundred users' networks (status 0), not missing assets, so the rate swings with a handful of bad sessions. Watch it, but the actionable fixes are the technology-names CORS issue and the EUI null guard.",
    data: [
      { label: `${kgLaunchMonthI} (launch)`,  value: `${kgLaunchRateI} errors / 100 visits` },
      { label: `${kgLowMonthI} (low)`,        value: `${kgLowRateI} errors / 100 visits`    },
      { label: `${kgCurrMonthI} (latest)`,    value: `${kgCurrRateI} errors / 100 visits`   },
    ],
  },
  {
    id: 22,
    color: "border-l-violet-500",
    dot: "bg-violet-500",
    tag: "Retention Signal",
    title: "RUI and EUI return rates are climbing — habitual use is forming",
    metric: `RUI ${ruiRetI}% · EUI ${euiRetI}% · KG Explorer ${kgRetI}% in ${fmtMY(latestRetMonthI)}`,
    implication:
      "RUI's high return rate reflects tissue registration as a professional recurring task. KG Explorer building from near-zero to meaningful return rates in months is strong. Invest in bookmarking, sharing, and keyboard shortcuts to deepen these habits.",
    data: [
      { label: "RUI return rate",         value: `${ruiRetI}%`  },
      { label: "EUI return rate",         value: `${euiRetI}%`  },
      { label: "KG Explorer return rate", value: `${kgRetI}%`   },
    ],
  },
  {
    id: 23,
    color: "border-l-sky-400",
    dot: "bg-sky-400",
    tag: "Power Users",
    title: `Top cross-tool combo: ${topComboI?.combo_label ?? "—"} — the full atlas workflow`,
    metric: `${multiTotalI.toLocaleString()} users visited 2+ tools · top combo: ${topComboI?.count ?? 0} users`,
    implication:
      "Power users who chain multiple tools are your highest-value audience. Surface contextual deep-links between the top 3 combos (CDE+EUI+RUI, EUI+RUI, EUI+KG) directly in each tool's UI. Even a 5% increase in the multi-tool rate would represent hundreds of higher-engagement sessions.",
    data: [
      { label: "Top combo",              value: topComboI?.combo_label ?? "—"              },
      { label: "Top combo users",        value: (topComboI?.count ?? 0).toLocaleString()    },
      { label: "Total multi-tool users", value: multiTotalI.toLocaleString()                },
    ],
  },

  // ── TRAFFIC & GEOGRAPHY ───────────────────────────────────────────────────
  {
    id: 20,
    color: "border-l-orange-400",
    dot: "bg-orange-400",
    tag: "Engagement",
    title: `Engagement has a long tail — ${bouncePct}% bounce, but ${deep11Pct}% of sessions go 11+ events deep`,
    metric: `${bouncePct}% single-event bounces · ${deep11Pct}% with 11+ events`,
    implication:
      "Casual visitors and power users coexist. Design for both: add immediate value indicators on first load to hook bouncers, and invest in advanced features for power users who return.",
    data: [
      { label: "Single-event bounces",     value: `${singleBounce.toLocaleString()} (${bouncePct}%)` },
      { label: "Sessions with 11+ events", value: `${deep11.toLocaleString()} (${deep11Pct}%)`        },
      { label: "Sessions with 20+ events", value: `${deep20.toLocaleString()} (${deep20Pct}%)`        },
    ],
  },
  {
    id: 15,
    color: "border-l-rose-400",
    dot: "bg-rose-400",
    tag: "Global Reach",
    title: "Asia-Pacific accounts for nearly 1 in 3 visits",
    metric: `${apacVisits.toLocaleString()} visits (${apacPct}%) from Asia-Pacific`,
    implication:
      "Asia-Pacific is the #2 market by region. Ensure HRA tools are geographically distributed to minimize latency for Asian users, and consider outreach to HK, SG, and JP institutions.",
    data: [
      { label: "Asia-Pacific total", value: `${apacVisits.toLocaleString()} visits (${apacPct}%)` },
      { label: "Hong Kong rank",     value: `#${hkRank} globally`                                },
      { label: "Singapore rank",     value: `#${sgRank} globally`                                },
    ],
  },
  {
    id: 16,
    color: "border-l-yellow-500",
    dot: "bg-yellow-500",
    tag: "Anomaly",
    title: "Ecuador, Bulgaria, and Seychelles show suspicious traffic volume",
    metric: `EC: ${ecVisits} · BG: ${bgVisits} · SC: ${scVisits}`,
    implication:
      "Cross-reference CloudFront IP addresses for Ecuador and Seychelles traffic against known CDN ranges. If confirmed as CDN artifacts, exclude from geographic analyses.",
    data: [
      { label: "Ecuador rank",          value: `#${ecRank} globally (${ecVisits.toLocaleString()})` },
      { label: "Bulgaria",              value: `${bgVisits.toLocaleString()} visits`               },
      { label: "Seychelles (pop 100K)", value: `${scVisits.toLocaleString()} visits`              },
    ],
  },
];

const gridItems = SECTION_GROUPS.flatMap(({ name, ids }, sectionIdx) => [
  { kind: "header" as const, name, sectionIdx },
  ...ids.map((id) => ({ kind: "card" as const, id })),
]);

const byId = Object.fromEntries(insights.map((i) => [i.id, i]));

export default function InsightsPage() {
  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Key Insights</div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">What the Data Tells Us</h1>
        <p className="text-zinc-600 dark:text-zinc-400 text-sm max-w-2xl">
          23 actionable findings derived from CloudFront log analysis across{" "}
          <span className="text-zinc-700 dark:text-zinc-300 font-medium">{monthCount} months</span> ({dataRange}) of HRA tool usage data, covering
          traffic patterns, feature adoption, user behavior, and geographic distribution.
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Total Insights" value="23" sub="Across 6 categories"              accent="text-blue-400"   />
        <StatCard label="Event Patterns"  value="4"  sub="Systemic academic cycle"          accent="text-amber-400"  />
        <StatCard label="Hidden Features" value="2"  sub="Opacity controls, CDE export"    accent="text-violet-400" />
        <StatCard label="Quality Issues"  value="3"  sub="Errors, error rate drop, anomalies" accent="text-red-400" />
      </div>

      {/* Bento grid — uniform col-span-1 cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {gridItems.map((item) => {
          if (item.kind === "header") {
            return (
              <div
                key={`h-${item.name}`}
                className={`col-span-full flex items-center gap-3 ${item.sectionIdx > 0 ? "mt-4" : ""}`}
              >
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-widest px-2">
                  {item.name}
                </span>
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
              </div>
            );
          }

          const insight = byId[item.id];
          const chart   = INSIGHT_CHARTS[item.id];

          return (
            <div
              key={item.id}
              className={`bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 border-l-4 ${insight.color} rounded-xl p-4 flex flex-col gap-3`}
            >
              {/* Tag */}
              <div className="flex items-center gap-2">
                <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${insight.dot}`} />
                <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                  #{insight.id} · {insight.tag}
                </span>
              </div>

              {/* Title + metric */}
              <div>
                <h2 className="text-sm font-bold text-zinc-800 dark:text-zinc-100 leading-snug">{insight.title}</h2>
                <p className="text-xs font-medium text-zinc-500 mt-1">{insight.metric}</p>
              </div>

              {/* Chart or data chips */}
              {chart ? (
                <div className="border-t border-zinc-200/50 dark:border-zinc-800/50 pt-2">
                  {chart}
                </div>
              ) : (
                <div className="flex flex-col gap-1 border-t border-zinc-200/50 dark:border-zinc-800/50 pt-2">
                  {insight.data.map((d) => (
                    <div key={d.label} className="flex justify-between items-baseline gap-2 bg-zinc-100 dark:bg-zinc-800/40 rounded px-2.5 py-1.5">
                      <span className="text-[10px] text-zinc-500 leading-tight">{d.label}</span>
                      <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums shrink-0 flex items-baseline gap-0">
                        {d.value}{"hc" in d && d.hc && <HcMark />}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Implication */}
              <div className="flex items-start gap-1.5 bg-zinc-100 dark:bg-zinc-800/30 rounded-lg p-2.5 mt-auto">
                <span className="text-[10px] text-zinc-400 dark:text-zinc-600 mt-0.5 shrink-0">→</span>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">{insight.implication}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
