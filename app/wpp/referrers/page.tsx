import ChartCard from "../../components/ChartCard";
import StatCard from "../../components/StatCard";
import DonutChart from "../../components/charts/DonutChart";
import Top404Chart from "../../components/charts/Top404Chart";
import WPPTrendChart from "../../components/charts/WPPTrendChart";
import InsightCard, { B, PageHeader, SectionLabel } from "../../components/InsightCard";
import { REFERRER_COLORS, fmtCompact, pct } from "../format";

import referrers from "../../../public/data/wpp/wpp_referrers.json";
import domains from "../../../public/data/wpp/wpp_referrer_domains.json";
import trend from "../../../public/data/wpp/wpp_referrer_trend.json";

const total = referrers.reduce((s, d) => s + d.count, 0);
const get = (k: string) => referrers.find((d) => d.source === k)?.count ?? 0;
const external = referrers.filter((d) => !["Direct", "Self (WPP)"].includes(d.source));
const externalTotal = external.reduce((s, d) => s + d.count, 0);
const dev = get("Dev / Preview");
const google = get("Google");

const TREND_KEYS = ["Direct", "Google", "Dev / Preview", "Stanford", "GitHub", "CNS / IU / HRA", "Other Search", "AI Assistants", "Other"];
const trendSeries = TREND_KEYS.filter((k) => k in (trend[0] ?? {})).map((k) => ({ key: k, name: k, color: REFERRER_COLORS[k] ?? "#71717a" }));

export default function WPPReferrersPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Referrers">
        How human visitors reach WPP. The <code>referrer</code> field holds the referring host. Internal navigation
        between WPP hosts is classed as “Self”, and localhost / Netlify preview builds as “Dev / Preview”.
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Direct" value={`${pct(get("Direct"), total)}%`} sub="no referrer" />
        <StatCard label="Internal (Self)" value={`${pct(get("Self (WPP)"), total)}%`} sub="navigation between WPP hosts" accent="text-teal-500" />
        <StatCard label="External" value={fmtCompact(externalTotal)} sub={`${pct(externalTotal, total)}% of requests`} accent="text-sky-500" />
        <StatCard label="Dev / Preview" value={fmtCompact(dev)} sub="localhost + Netlify previews" accent="text-rose-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Referrer Classes" subtitle="All human requests (probes excluded)">
          <DonutChart data={referrers.map((d) => ({ name: d.source, value: d.count, color: REFERRER_COLORS[d.source] ?? "#71717a" }))} unit="requests" />
        </ChartCard>
        <ChartCard title="External Referrers" subtitle="Excluding Direct and Self">
          <DonutChart data={external.map((d) => ({ name: d.source, value: d.count, color: REFERRER_COLORS[d.source] ?? "#71717a" }))} unit="requests" />
        </ChartCard>
      </div>

      <ChartCard title="Referrer Trend" subtitle="Monthly human requests by referrer class (Self excluded)">
        <WPPTrendChart data={trend} series={trendSeries} kind="bar" />
      </ChartCard>

      <ChartCard title="Top External Referring Domains" subtitle="Hosts outside WPP sending traffic">
        <Top404Chart data={domains.map((d) => ({ path: d.domain, count: d.count }))} color="#0ea5e9" label="requests" />
      </ChartCard>

      <SectionLabel>Referrer Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Dev Builds Hit Prod" dot="bg-rose-500">
          <B>{fmtCompact(dev)}</B> requests came from localhost or Netlify PR previews, more than Google sends (
          {fmtCompact(google)}). Development builds call the production KG/CDN, which inflates the usage numbers.
        </InsightCard>
        <InsightCard title="Search Is Small" dot="bg-blue-500">
          Google accounts for only <B>{pct(google, total)}%</B> of human requests. Discovery is mostly direct links and
          partner sites, which suggests room for SEO work on the new portal.
        </InsightCard>
        <InsightCard title="Partner Network" dot="bg-red-700">
          Stanford ({fmtCompact(get("Stanford"))}), GitHub Pages ({fmtCompact(get("GitHub"))}) and CNS/IU/HRA (
          {fmtCompact(get("CNS / IU / HRA"))}) are the main partner referrers, reflecting the WPP consortium.
        </InsightCard>
      </div>
    </div>
  );
}
