import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import TrafficDonut from "../components/charts/TrafficDonut";
import DonutChart from "../components/charts/DonutChart";
import TopPagesChart from "../components/charts/TopPagesChart";
import WPPTrendChart from "../components/charts/WPPTrendChart";
import InsightCard, { B, NoteBanner, PageHeader, SectionLabel } from "../components/InsightCard";
import { SECTION_COLORS, fmtCompact, fmtDay, fmtMonthLong, pct } from "./format";

import metadata from "../../public/data/wpp/wpp_data_metadata.json";
import trafficTypes from "../../public/data/wpp/wpp_traffic_types.json";
import monthlyVisits from "../../public/data/wpp/wpp_monthly_visits.json";
import sections from "../../public/data/wpp/wpp_section_breakdown.json";
import topPages from "../../public/data/wpp/wpp_top_pages.json";
import geoData from "../../public/data/wpp/wpp_geo_distribution.json";
import cachePerformance from "../../public/data/wpp/wpp_cache_performance.json";
import dataProducts from "../../public/data/wpp/wpp_data_products.json";
import organSystems from "../../public/data/wpp/wpp_kg_organ_systems.json";
import monthlyUsers from "../../public/data/wpp/wpp_monthly_unique_users.json";

/* ── Derived stats ──────────────────────────────────────────────────────────── */
const totalRequests = trafficTypes.reduce((s, d) => s + d.count, 0);
const humanCount = trafficTypes.find((d) => d.type === "Likely Human")?.count ?? 0;
const probeCount = sections.find((d) => d.section === "Scanner / Probe")?.count ?? 0;
const genuineHuman = humanCount - probeCount;
const countryCount = geoData.length;
const dpDownloads = dataProducts.reduce((s, d) => s + d.downloads, 0);
const kgSectionTotal = sections
  .filter((d) => d.section.startsWith("KG") || d.section === "SPARQL")
  .reduce((s, d) => s + d.count, 0);

const fullMonths = monthlyVisits.slice(1, -1); // first/last months are partial
const peak = fullMonths.reduce((mx, d) => (d.human > mx.human ? d : mx), fullMonths[0]);
const prevOfPeak = monthlyVisits[monthlyVisits.findIndex((d) => d.month_year === peak.month_year) - 1];
const peakGrowth = prevOfPeak ? (peak.human / prevOfPeak.human).toFixed(1) : "–";
const peakUsers = monthlyUsers.find((d) => d.month_year === peak.month_year)?.unique_sessions ?? 0;

const homepage = topPages.find((d) => d.page === "/");
const homeShare = pct(homepage?.visits ?? 0, topPages.reduce((s, d) => s + d.visits, 0), 0);

const CACHE_COLORS: Record<string, string> = {
  Hit: "#10b981",
  RefreshHit: "#34d399",
  Miss: "#f59e0b",
  Error: "#f43f5e",
  Redirect: "#8b5cf6",
  FunctionGeneratedResponse: "#0ea5e9",
  FunctionValidationError: "#be123c",
};
const cacheTotal = cachePerformance.reduce((s, d) => s + d.count, 0);
const cacheHits = cachePerformance.filter((d) => d.result_type.includes("Hit")).reduce((s, d) => s + d.count, 0);

const sectionDonut = sections
  .filter((d) => d.section !== "Scanner / Probe")
  .map((d) => ({ name: d.section, value: d.count, color: SECTION_COLORS[d.section] ?? "#71717a" }));

const dateRange = `${fmtDay(metadata.first_date)} – ${fmtDay(metadata.last_date)}`;

export default function WPPOverviewPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Whole Person Physiome — Overview">
        CloudFront usage for wholepersonphysiome.org: the portal (www), the knowledge graph and PURL
        servers (kg / purl), and the data-product CDN (cdn). {dateRange}.
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Total Requests" value={fmtCompact(totalRequests)} sub={`${pct(humanCount, totalRequests)}% labelled human`} />
        <StatCard label="Genuine Human" value={fmtCompact(genuineHuman)} sub={`after removing ${fmtCompact(probeCount)} probes`} accent="text-teal-500" />
        <StatCard label="Unique Visitors" value={fmtCompact(metadata.unique_visitors)} sub="distinct anon_id" />
        <StatCard label="Countries" value={String(countryCount)} sub={`since ${fmtDay(metadata.geo_first_date)}`} accent="text-sky-500" />
        <StatCard label="KG Requests" value={fmtCompact(kgSectionTotal)} sub={`${organSystems.length} organ systems`} accent="text-indigo-400" />
        <StatCard label="Data Products" value={fmtCompact(dpDownloads)} sub="CDN downloads (top 25)" accent="text-amber-500" />
      </div>

      <ChartCard
        title="Monthly Requests"
        subtitle="Human, bot, and AI-bot requests per month across all WPP hosts (stacked). March and December are partial."
        badge="Monthly"
        badgeColor="bg-teal-500/10 text-teal-500 border-teal-500/20"
      >
        <WPPTrendChart
          data={monthlyVisits}
          series={[
            { key: "human", name: "Human", color: "#14b8a6" },
            { key: "bot", name: "Bot", color: "#f43f5e" },
            { key: "ai_bot", name: "AI Bot", color: "#f59e0b" },
          ]}
        />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="Traffic Composition" subtitle="All requests by traffic_type">
          <TrafficDonut data={trafficTypes} />
        </ChartCard>
        <ChartCard title="Human Traffic by Section" subtitle="Excludes scanner/probe requests">
          <DonutChart data={sectionDonut} unit="requests" />
        </ChartCard>
        <ChartCard title="CDN Edge Results" subtitle={`${pct(cacheHits, cacheTotal)}% served from edge cache (Hit + RefreshHit)`}>
          <DonutChart
            data={cachePerformance.map((d) => ({ name: d.result_type, value: d.count, color: CACHE_COLORS[d.result_type] ?? "#71717a" }))}
            unit="requests"
          />
        </ChartCard>
      </div>

      <ChartCard title="Top Portal Pages" subtitle="Human page views on www.wholepersonphysiome.org (probes excluded)">
        <TopPagesChart data={topPages} count={15} />
      </ChartCard>

      <SectionLabel>Highlights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Peak Month" dot="bg-teal-500">
          <B>{fmtMonthLong(peak.month_year)}</B> was the busiest full month with <B>{fmtCompact(peak.human)}</B> human
          requests ({peakGrowth}× the previous month) from <B>{fmtCompact(peakUsers)}</B> unique visitors.
        </InsightCard>
        <InsightCard title="Homepage-Heavy" dot="bg-sky-500">
          The homepage accounts for <B>{homeShare}%</B> of portal page views. Most visitors land on <code>/</code> and
          leave; inner pages such as /data and /events each draw only a few hundred views.
        </InsightCard>
        <InsightCard title="Probe Noise" dot="bg-stone-500">
          <B>{pct(probeCount, humanCount)}%</B> of requests labelled “Likely Human” are actually scanners (Swagger,
          .env, WordPress, MCP probes). All page-level charts on this dashboard filter them out.
        </InsightCard>
      </div>

      <NoteBanner>
        Country data is only present from <B>{fmtDay(metadata.geo_first_date)}</B>; geography figures cover that
        window only.
      </NoteBanner>
    </div>
  );
}
