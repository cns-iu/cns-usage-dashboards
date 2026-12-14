import StatCard from "../../components/StatCard";
import ChartCard from "../../components/ChartCard";
import EventTypesChart from "../../components/charts/EventTypesChart";
import Top404Chart from "../../components/charts/Top404Chart";
import SessionDepthChart from "../../components/charts/SessionDepthChart";
import WPPTrendChart from "../../components/charts/WPPTrendChart";
import InsightCard, { B, NoteBanner, PageHeader, SectionLabel } from "../../components/InsightCard";
import { fmtDay, pct } from "../format";

import metadata from "../../../public/data/wpp/wpp_data_metadata.json";
import eventTypes from "../../../public/data/wpp/wpp_event_types.json";
import uiPaths from "../../../public/data/wpp/wpp_top_ui_paths.json";
import telMonthly from "../../../public/data/wpp/wpp_telemetry_monthly.json";
import telSessions from "../../../public/data/wpp/wpp_telemetry_sessions.json";

const totalEvents = eventTypes.reduce((s, d) => s + d.count, 0);
const clicks = eventTypes.find((d) => d.event === "click")?.count ?? 0;
const totalSessions = telSessions.reduce((s, d) => s + d.sessions, 0);
const devEvents = telMonthly.reduce((s, d) => s + d.dev, 0);
const chromePaths = uiPaths
  .filter((d) => d.path.startsWith("header-shell") || d.path.startsWith("cookie-banner"))
  .reduce((s, d) => s + d.count, 0);
const filterPaths = uiPaths.filter((d) => d.path.startsWith("multi-select-filter")).reduce((s, d) => s + d.count, 0);

export default function WPPInteractionsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Interactions">
        In-app telemetry sent by the WPP portal to <code>/tr</code> (production) and <code>/tr-dev</code>. Each
        event carries a session id, an event type and a UI path, as in HRA tool telemetry.
      </PageHeader>

      <NoteBanner>
        Telemetry starts on <B>{fmtDay(metadata.telemetry_first_date)}</B> and has only {totalEvents} human events so far,
        so treat these charts as early signals.
      </NoteBanner>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Events" value={String(totalEvents)} sub={`${pct(clicks, totalEvents, 0)}% clicks`} accent="text-pink-500" />
        <StatCard label="Sessions" value={String(totalSessions)} sub="distinct sessionId" />
        <StatCard label="Events / Session" value={(totalEvents / Math.max(totalSessions, 1)).toFixed(1)} sub="mean depth" />
        <StatCard label="Dev Endpoint" value={`${pct(devEvents, totalEvents, 0)}%`} sub={`${devEvents} events on /tr-dev`} accent="text-amber-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Event Types" subtitle="statistics:* events by type">
          <EventTypesChart data={eventTypes} />
        </ChartCard>
        <ChartCard title="Session Depth" subtitle="Telemetry events per session">
          <SessionDepthChart data={telSessions} />
        </ChartCard>
      </div>

      <ChartCard title="Top UI Paths" subtitle="Component path reported with each event">
        <Top404Chart data={uiPaths} color="#ec4899" label="events" />
      </ChartCard>

      <ChartCard title="Telemetry by Month" subtitle="Production vs dev endpoint">
        <WPPTrendChart
          data={telMonthly}
          kind="bar"
          series={[
            { key: "prod", name: "/tr (prod)", color: "#ec4899" },
            { key: "dev", name: "/tr-dev", color: "#f9a8d4" },
          ]}
        />
      </ChartCard>

      <SectionLabel>Interaction Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Chrome, Not Content" dot="bg-pink-500">
          <B>{pct(chromePaths, totalEvents, 0)}%</B> of events come from the header shell and cookie banner. Hardly any
          interactions reach page content yet.
        </InsightCard>
        <InsightCard title="Filters Are Used" dot="bg-violet-500">
          The multi-select filter (data tables) accounts for <B>{filterPaths}</B> events, the most-used content control.
        </InsightCard>
        <InsightCard title="Dev Traffic Mixed In" dot="bg-amber-500">
          <B>{devEvents}</B> events went to <code>/tr-dev</code> from the same CloudFront distribution. Filter these out
          (as here) before reading production behaviour.
        </InsightCard>
      </div>
    </div>
  );
}
