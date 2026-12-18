import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import DonutChart from "../components/charts/DonutChart";
import WPPTrendChart from "../components/charts/WPPTrendChart";
import InsightCard, { B, NoteBanner, PageHeader, SectionLabel } from "../components/InsightCard";
import { ENV_COLORS, fmtCompact, fmtDay, pct } from "./format";

import metadata from "../../public/data/mhu/mhu_data_metadata.json";
import stats from "../../public/data/mhu/mhu_stats.json";
import daily from "../../public/data/mhu/mhu_daily.json";
import weekly from "../../public/data/mhu/mhu_weekly.json";
import environments from "../../public/data/mhu/mhu_environments.json";
import widgets from "../../public/data/mhu/mhu_hra_widgets.json";

/* ── Derived stats ──────────────────────────────────────────────────────────── */
const eui = widgets.find((d) => d.widget === "ccf-eui");
const previewHra = environments.find((d) => d.env === "Netlify Preview")?.hra_requests ?? 0;
const peakDay = daily.reduce((mx, d) => (d.hra_visitors > mx.hra_visitors ? d : mx), daily[0]);
const telCoverage = pct(stats.tel_sessions, stats.hra_visitors, 0);

const WIDGET_COLORS = ["#a855f7", "#ec4899", "#6366f1", "#f59e0b"];

export default function MHUOverviewPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Multiscale Human Data Showcase — Overview">
        Usage of{" "}
        <a className="underline" href="https://multiscalehuman.github.io/" target="_blank" rel="noreferrer">
          multiscalehuman.github.io
        </a>
        , combined from two log sources. The site sends its own telemetry to <code>/tr-mhu</code> on the CNS
        CloudFront distribution. The HRA web components it embeds (EUI, CDE) are served by humanatlas.io, so their
        requests show up in the HRA logs with an MHU referrer. Figures are production only (multiscalehuman.github.io)
        unless stated. {fmtDay(metadata.first_date)} – {fmtDay(metadata.last_date)}.
      </PageHeader>

      <NoteBanner>
        The two sources end on different days: MHU telemetry runs to <B>{fmtDay(metadata.telemetry_last_date)}</B>{" "}
        (CNS logs), HRA embed traffic to <B>{fmtDay(metadata.hra_last_date)}</B> (HRA logs).
      </NoteBanner>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Visitors" value={fmtCompact(stats.hra_visitors)} sub="distinct anon_id loading HRA widgets" accent="text-purple-500" />
        <StatCard label="Widget Loads" value={fmtCompact(stats.widget_loads)} sub={`${pct(eui?.loads ?? 0, stats.widget_loads, 0)}% EUI`} accent="text-fuchsia-500" />
        <StatCard label="HRA Requests" value={fmtCompact(stats.hra_requests)} sub="API, 3D models, JS/CSS, /tr" />
        <StatCard label="3D Organ Loads" value={fmtCompact(stats.organ_model_loads)} sub=".glb reference organs" accent="text-indigo-400" />
        <StatCard label="MHU Events" value={fmtCompact(stats.tel_events)} sub={`${stats.tel_sessions} sessions on /tr-mhu`} accent="text-pink-500" />
        <StatCard label="Countries" value={String(stats.countries)} sub="from HRA embed requests" accent="text-sky-500" />
      </div>

      <ChartCard
        title="Daily Activity"
        subtitle="Production only. Visitors loading HRA widgets, widget (wc.js) loads, and MHU telemetry sessions per day."
        badge="Daily"
        badgeColor="bg-purple-500/10 text-purple-500 border-purple-500/20"
      >
        <WPPTrendChart
          data={daily}
          xKey="date"
          xFormat="week"
          kind="line"
          stacked={false}
          series={[
            { key: "hra_visitors", name: "Visitors (HRA embeds)", color: "#a855f7" },
            { key: "widget_loads", name: "Widget loads", color: "#d946ef" },
            { key: "tel_sessions", name: "MHU telemetry sessions", color: "#f59e0b" },
          ]}
        />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="Embedded HRA Widgets" subtitle="Production wc.js loads by web component">
          <DonutChart
            data={widgets.map((d, i) => ({ name: d.name, value: d.loads, color: WIDGET_COLORS[i % WIDGET_COLORS.length] }))}
            unit="loads"
          />
        </ChartCard>
        <ChartCard title="HRA Requests by Origin" subtitle="Human requests: production site vs Netlify PR previews">
          <DonutChart
            data={environments
              .filter((d) => d.hra_requests > 0)
              .map((d) => ({ name: d.env, value: d.hra_requests, color: ENV_COLORS[d.env] ?? "#71717a" }))}
            unit="requests"
          />
        </ChartCard>
        <ChartCard title="MHU Telemetry by Origin" subtitle="Human /tr-mhu + /tr-mhu-dev events">
          <DonutChart
            data={environments
              .filter((d) => d.tel_events > 0)
              .map((d) => ({ name: d.env, value: d.tel_events, color: ENV_COLORS[d.env] ?? "#71717a" }))}
            unit="events"
          />
        </ChartCard>
      </div>

      <ChartCard title="Weekly HRA Requests from MHU" subtitle="Production vs Netlify preview builds (week starting Monday)">
        <WPPTrendChart
          data={weekly}
          xKey="week"
          xFormat="week"
          kind="bar"
          series={[
            { key: "production", name: "Production", color: ENV_COLORS["Production"] },
            { key: "preview", name: "Netlify Preview", color: ENV_COLORS["Netlify Preview"] },
          ]}
        />
      </ChartCard>

      <SectionLabel>Highlights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="The EUI Is the Draw" dot="bg-purple-500">
          <B>{fmtCompact(eui?.visitors ?? 0)}</B> of {stats.hra_visitors} visitors loaded the embedded EUI, so most
          visits reach the 3D body view on the home page. Busiest day: <B>{fmtDay(peakDay.date)}</B> with{" "}
          {peakDay.hra_visitors} visitors.
        </InsightCard>
        <InsightCard title="Telemetry Undercounts" dot="bg-amber-500">
          MHU&apos;s own telemetry recorded <B>{stats.tel_sessions}</B> sessions, about {telCoverage}% of the visitors
          seen through HRA embeds. Events are tagged with cookie-consent categories (<code>statistics:</code>,{" "}
          <code>necessary:</code>), which suggests that usage events are only sent after consent.
        </InsightCard>
        <InsightCard title="Preview Builds" dot="bg-pink-500">
          <B>{fmtCompact(previewHra)}</B> HRA requests ({pct(previewHra, stats.hra_requests_all_env)}%) came from
          Netlify PR previews. They are excluded from the production figures here, but they are counted in the HRA
          dashboard.
        </InsightCard>
      </div>
    </div>
  );
}
