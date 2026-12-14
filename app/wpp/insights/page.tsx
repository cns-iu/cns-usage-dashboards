import ChartCard from "../../components/ChartCard";
import DonutChart from "../../components/charts/DonutChart";
import WPPTrendChart from "../../components/charts/WPPTrendChart";
import { B, PageHeader, SectionLabel } from "../../components/InsightCard";
import { SECTION_COLORS, fmtCompact, fmtMonthLong, pct, titleCase } from "../format";

import stats from "../../../public/data/wpp/wpp_insight_stats.json";
import monthlyVisits from "../../../public/data/wpp/wpp_monthly_visits.json";
import monthlyUsers from "../../../public/data/wpp/wpp_monthly_unique_users.json";
import signals from "../../../public/data/wpp/wpp_security_signals.json";
import organSystems from "../../../public/data/wpp/wpp_kg_organ_systems.json";
import dataProducts from "../../../public/data/wpp/wpp_data_products.json";
import referrers from "../../../public/data/wpp/wpp_referrers.json";
import uiPaths from "../../../public/data/wpp/wpp_top_ui_paths.json";
import contentYaml from "../../../public/data/wpp/wpp_portal_content_yaml.json";
import sectionMonthly from "../../../public/data/wpp/wpp_section_monthly.json";

// ── Derived values (recomputed at build time from the JSON, so they stay correct after a data refresh) ──
const full = monthlyVisits.slice(1, -1);
const peak = full.reduce((mx, d) => (d.human > mx.human ? d : mx), full[0]);
const peakIdx = monthlyVisits.findIndex((d) => d.month_year === peak.month_year);
const prev = monthlyVisits[peakIdx - 1];
const peakUsers = monthlyUsers.find((d) => d.month_year === peak.month_year)?.unique_sessions ?? 0;
const prevUsers = monthlyUsers.find((d) => d.month_year === prev?.month_year)?.unique_sessions ?? 0;

const probeShare = pct(stats.human_probe_requests, stats.human_requests);
const mcp = signals.find((d) => d.signal_type === "MCP/SSE endpoint probing");
const headlessShare = pct(stats.digital_objects_headless, stats.digital_objects_requests, 0);
const topOrgan = organSystems[0];
const csvDl = dataProducts.filter((d) => d.type === "CSV report").reduce((s, d) => s + d.downloads, 0);
const dpDl = dataProducts.reduce((s, d) => s + d.downloads, 0);
const refTotal = referrers.reduce((s, d) => s + d.count, 0);
const dev = referrers.find((d) => d.source === "Dev / Preview")?.count ?? 0;
const google = referrers.find((d) => d.source === "Google")?.count ?? 0;
const totalRequests = monthlyVisits.reduce((s, d) => s + d.total, 0);
const uiTotal = uiPaths.reduce((s, d) => s + d.count, 0);
const chrome = uiPaths.filter((d) => /^(header-shell|cookie-banner)/.test(d.path)).reduce((s, d) => s + d.count, 0);
const landingYaml = contentYaml.find((d) => d.page === "landing")?.loads ?? 0;
const innerYaml = contentYaml.filter((d) => d.page !== "landing").reduce((s, d) => s + d.loads, 0);

const probeDonut = [
  { name: "Genuine human", value: stats.human_requests - stats.human_probe_requests, color: "#14b8a6" },
  { name: "Probes labelled human", value: stats.human_probe_requests, color: "#78716c" },
];

interface Insight {
  id: number;
  tag: string;
  tagColor: string;
  title: string;
  body: React.ReactNode;
  action?: string;
}

const insights: Insight[] = [
  {
    id: 1,
    tag: "Growth",
    tagColor: "bg-teal-500/10 text-teal-500 border-teal-500/20",
    title: `${fmtMonthLong(peak.month_year)} surge`,
    body: (
      <>Human requests reached <B>{fmtCompact(peak.human)}</B> in {fmtMonthLong(peak.month_year)},{" "}
        <B>{prev ? (peak.human / prev.human).toFixed(1) : "–"}×</B> the previous month, and unique visitors rose from{" "}
        {fmtCompact(prevUsers)} to <B>{fmtCompact(peakUsers)}</B>.</>
    ),
    action: "Line this up with outreach events (consortium meetings, announcements) to see what drove it.",
  },
  {
    id: 2,
    tag: "Data quality",
    tagColor: "bg-stone-500/10 text-stone-400 border-stone-500/20",
    title: "A third of “human” traffic is scanners",
    body: (
      <><B>{probeShare}%</B> of requests labelled <code>Likely Human</code> ({fmtCompact(stats.human_probe_requests)}) are
        vulnerability scanners: Swagger/API discovery, <code>.env</code>/<code>.git</code> grabs, WordPress, favicon
        fingerprinting.</>
    ),
    action: "Feed these path signatures back into the upstream traffic_type classifier shared with HRA/CNS.",
  },
  {
    id: 3,
    tag: "Security",
    tagColor: "bg-teal-500/10 text-teal-500 border-teal-500/20",
    title: "AI tool servers are being hunted",
    body: (
      <><B>{fmtCompact(mcp?.count ?? 0)}</B> requests probed MCP/SSE endpoints on{" "}
        <B>{stats.mcp_probe_hosts} of {stats.total_hosts}</B> hosts, including raw CloudFront aliases. All were
        refused.</>
    ),
    action: "Keep MCP endpoints off public distributions, or put them behind auth, if WPP ever ships one.",
  },
  {
    id: 4,
    tag: "KG",
    tagColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    title: "Headless browsers pull the full KG",
    body: (
      <><code>/kg/digital-objects.jsonld</code> was requested <B>{fmtCompact(stats.digital_objects_requests)}</B> times;{" "}
        <B>{headlessShare}%</B> came from HeadlessChrome, i.e. automated harvesting or prerendering, not people
        browsing.</>
    ),
    action: "Consider caching headers / a compressed dump so harvesters do not cost origin bandwidth.",
  },
  {
    id: 5,
    tag: "KG",
    tagColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    title: `${titleCase(topOrgan.organ_system)} leads organ-system interest`,
    body: (
      <><B>{topOrgan.users}</B> users viewed {titleCase(topOrgan.organ_system)} objects, ahead of{" "}
        {organSystems.slice(1, 3).map((d) => titleCase(d.organ_system)).join(" and ")}. All{" "}
        {organSystems.length} systems get some traffic.</>
    ),
  },
  {
    id: 6,
    tag: "Data products",
    tagColor: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    title: "CSV reports are the main CDN draw",
    body: (
      <>CSV reports account for <B>{pct(csvDl, dpDl, 0)}%</B> of data-product downloads, led by the growth and
        temporal-spatial count reports.</>
    ),
    action: "Publish these as versioned datasets (e.g. with DOIs) so their use can be cited.",
  },
  {
    id: 7,
    tag: "Referrers",
    tagColor: "bg-rose-500/10 text-rose-400 border-rose-500/20",
    title: "Dev builds out-refer Google",
    body: (
      <>Localhost and Netlify preview builds sent <B>{fmtCompact(dev)}</B> requests ({pct(dev, refTotal)}%), versus{" "}
        <B>{fmtCompact(google)}</B> from Google. Developer activity is mixed into production usage.</>
    ),
    action: "Point preview builds at a staging KG/CDN, or tag them, so they can be filtered out.",
  },
  {
    id: 8,
    tag: "Infrastructure",
    tagColor: "bg-sky-500/10 text-sky-500 border-sky-500/20",
    title: "Raw CloudFront aliases are exposed",
    body: (
      <><B>{pct(stats.cloudfront_alias_requests, totalRequests)}%</B> of all requests (
        {fmtCompact(stats.cloudfront_alias_requests)}) went to <code>*.cloudfront.net</code> hostnames instead of
        wholepersonphysiome.org.</>
    ),
    action: "Restrict distributions to the custom domain (e.g. a CloudFront Function that rejects other Host headers).",
  },
  {
    id: 9,
    tag: "Portal",
    tagColor: "bg-teal-500/10 text-teal-500 border-teal-500/20",
    title: `New portal live since ${stats.new_portal_first_month ? fmtMonthLong(stats.new_portal_first_month) : "–"}`,
    body: (
      <>The Angular portal&apos;s YAML content first appears in {stats.new_portal_first_month ? fmtMonthLong(stats.new_portal_first_month) : "–"}.
        Legacy WordPress URLs (<code>/wp-content</code>, <code>/team-2</code>, <code>/models</code>) still get requests (
        {fmtCompact(stats.legacy_wp_content_requests)} wp-content hits). The landing page renders{" "}
        <B>{fmtCompact(landingYaml)}</B> times vs {fmtCompact(innerYaml)} for all inner pages combined.</>
    ),
    action: "Add redirects from legacy WordPress paths to their new portal pages.",
  },
  {
    id: 10,
    tag: "Telemetry",
    tagColor: "bg-pink-500/10 text-pink-500 border-pink-500/20",
    title: "Telemetry sees mostly chrome",
    body: (
      <><B>{pct(chrome, uiTotal, 0)}%</B> of telemetry events come from the header shell and cookie banner. Content
        components (tables, filters) still need instrumenting before journeys can be analysed as in HRA.</>
    ),
  },
];

const sectionSeries = ["Portal Pages", "KG Datasets", "KG Digital Objects", "Data Products"]
  .filter((k) => k in (sectionMonthly[0] ?? {}))
  .map((k) => ({ key: k, name: k, color: SECTION_COLORS[k] ?? "#71717a" }));

export default function WPPInsightsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Insights">
        {insights.length} data-driven findings from the WPP CloudFront logs. Every number is recomputed from the
        generated JSON at build time.
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="What “Likely Human” Really Is" subtitle="Requests the UA classifier labelled human">
          <DonutChart data={probeDonut} unit="requests" />
        </ChartCard>
        <ChartCard title="Usage by Area" subtitle="Monthly human requests" className="lg:col-span-2">
          <WPPTrendChart data={sectionMonthly} series={sectionSeries} kind="line" stacked={false} height={280} />
        </ChartCard>
      </div>

      <SectionLabel>Findings</SectionLabel>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {insights.map((ins) => (
          <div key={ins.id} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-zinc-400">#{ins.id}</span>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${ins.tagColor}`}>{ins.tag}</span>
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{ins.title}</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{ins.body}</p>
            {ins.action && (
              <p className="text-xs text-zinc-500 border-t border-zinc-200 dark:border-zinc-800 pt-2 mt-1">
                <span className="font-semibold text-zinc-600 dark:text-zinc-300">Action:</span> {ins.action}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
