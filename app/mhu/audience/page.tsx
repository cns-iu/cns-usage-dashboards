import ChartCard from "../../components/ChartCard";
import StatCard from "../../components/StatCard";
import WorldMapChart from "../../components/charts/WorldMapChart";
import GeoBarChart from "../../components/charts/GeoBarChart";
import Top404Chart from "../../components/charts/Top404Chart";
import InsightCard, { B, PageHeader, SectionLabel } from "../../components/InsightCard";
import { ENV_COLORS, fmtCompact, pct } from "../format";

import stats from "../../../public/data/mhu/mhu_stats.json";
import geo from "../../../public/data/mhu/mhu_geo_distribution.json";
import origins from "../../../public/data/mhu/mhu_origins.json";
import environments from "../../../public/data/mhu/mhu_environments.json";

const visitorTotal = geo.reduce((s, d) => s + d.visitors, 0);
const us = geo.find((d) => d.c_country === "US");
const intl = visitorTotal - (us?.visitors ?? 0);
const second = geo[1];
const previews = origins.filter((d) => d.env === "Netlify Preview");
const prPreviews = previews.filter((d) => d.origin.startsWith("pr-"));
const preview = environments.find((d) => d.env === "Netlify Preview");

export default function MHUAudiencePage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Audience">
        Where MHU visitors come from. Country codes come from the HRA requests made by embedded widgets, because
        most MHU telemetry rows have no country. Origins are the referring hosts on those HRA requests:
        the production site, plus Netlify builds for pull-request and deploy previews.
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Countries" value={String(geo.length)} sub="production visitors" accent="text-sky-500" />
        <StatCard label="United States" value={`${pct(us?.visitors ?? 0, visitorTotal, 0)}%`} sub={`${us?.visitors ?? 0} visitors`} />
        <StatCard label="International" value={`${pct(intl, visitorTotal, 0)}%`} sub={`${intl} visitors`} accent="text-purple-500" />
        <StatCard label="Preview Origins" value={String(prPreviews.length)} sub={`PR previews · ${preview?.hra_visitors ?? 0} visitors`} accent="text-pink-400" />
      </div>

      <ChartCard title="World Map" subtitle="Production HRA-embed requests by country">
        <WorldMapChart data={geo} toolPref={[]} botData={[]} />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Visitors by Country" subtitle="Distinct anon_id (production)">
          <Top404Chart data={geo.map((d) => ({ path: d.c_country, count: d.visitors }))} color="#a855f7" label="visitors" />
        </ChartCard>
        <ChartCard title="Requests by Country" subtitle="Production HRA-embed requests">
          <GeoBarChart data={geo} />
        </ChartCard>
      </div>

      <ChartCard title="Referring Origins" subtitle="Human HRA requests by MHU origin (Netlify deploy-id previews grouped)">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-2 pr-3 font-medium">Origin</th>
                <th className="py-2 pr-3 font-medium">Environment</th>
                <th className="py-2 pr-3 font-medium text-right">Requests</th>
                <th className="py-2 font-medium text-right">Visitors</th>
              </tr>
            </thead>
            <tbody>
              {origins.map((o) => (
                <tr key={o.origin} className="border-b border-zinc-100 dark:border-zinc-800/60">
                  <td className="py-2 pr-3 font-mono text-xs">{o.origin}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: ENV_COLORS[o.env] ?? "#71717a" }} />
                      {o.env}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmtCompact(o.count)}</td>
                  <td className="py-2 text-right tabular-nums">{o.visitors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <SectionLabel>Audience Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="US-Led, Not US-Only" dot="bg-sky-500">
          The US accounts for <B>{pct(us?.visitors ?? 0, visitorTotal, 0)}%</B> of visitors.{" "}
          <B>{second?.c_country}</B> is second with {second?.visitors} visitors. {geo.length} countries in total, in
          only a few weeks of data.
        </InsightCard>
        <InsightCard title="Heavy Sessions" dot="bg-purple-500">
          A visitor generates <B>{(stats.hra_requests / Math.max(stats.hra_visitors, 1)).toFixed(0)}</B> HRA
          requests on average, because every EUI load fetches APIs and 3D models. Count visitors, not requests,
          when comparing countries.
        </InsightCard>
        <InsightCard title="Review Traffic" dot="bg-pink-500">
          <B>{prPreviews.length}</B> pull-request previews sent HRA traffic (
          {fmtCompact(preview?.hra_requests ?? 0)} requests). That is the MHU team reviewing changes, and it is
          kept out of the production figures.
        </InsightCard>
      </div>
    </div>
  );
}
