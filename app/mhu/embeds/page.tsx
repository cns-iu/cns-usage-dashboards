import StatCard from "../../components/StatCard";
import ChartCard from "../../components/ChartCard";
import DonutChart from "../../components/charts/DonutChart";
import EventTypesChart from "../../components/charts/EventTypesChart";
import Top404Chart from "../../components/charts/Top404Chart";
import InsightCard, { B, PageHeader, SectionLabel } from "../../components/InsightCard";
import { SECTION_COLORS, STATUS_COLORS, fmtCompact, pct, titleCase } from "../format";

import stats from "../../../public/data/mhu/mhu_stats.json";
import widgets from "../../../public/data/mhu/mhu_hra_widgets.json";
import sections from "../../../public/data/mhu/mhu_hra_sections.json";
import endpoints from "../../../public/data/mhu/mhu_hra_api_endpoints.json";
import organs from "../../../public/data/mhu/mhu_hra_organs.json";
import widgetEvents from "../../../public/data/mhu/mhu_hra_widget_event_types.json";
import widgetPaths from "../../../public/data/mhu/mhu_hra_widget_ui_paths.json";
import status from "../../../public/data/mhu/mhu_hra_status.json";

const eui = widgets.find((d) => d.widget === "ccf-eui");
const cde = widgets.find((d) => d.widget === "cde-visualization-wc");
const apiCalls = sections.find((d) => d.section.startsWith("HRA API"))?.count ?? 0;
const statusTotal = status.reduce((s, d) => s + d.count, 0);
const aborted = status.find((d) => d.status === 0)?.count ?? 0;
const http5xx = status.filter((d) => d.status >= 500).reduce((s, d) => s + d.count, 0);
const apiFailed = endpoints.reduce((s, d) => s + d.failed, 0);

// The EUI preloads a fixed set of reference organs when its scene first renders.
// Organs fetched by (nearly) every visitor who loads models are that preload set.
const maxOrganVisitors = organs.reduce((mx, d) => Math.max(mx, d.visitors), 0);
const preload = organs.filter((d) => d.visitors >= maxOrganVisitors * 0.8);
const onDemand = organs.filter((d) => d.visitors < maxOrganVisitors * 0.8);
const TOP_ORGANS = 20;
const widgetEventTotal = widgetEvents.reduce((s, d) => s + d.count, 0);
const spatial = widgetPaths.filter((d) => d.path.includes("spatial-search")).reduce((s, d) => s + d.count, 0);
const sceneClicks = widgetPaths.find((d) => d.path === "eui.body-ui.scene")?.count ?? 0;

export default function MHUEmbedsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Embedded HRA Tools">
        MHU embeds HRA web components (<code>&lt;hra-eui&gt;</code>, CDE visualization). Their code, API calls, 3D
        organ models and telemetry are served by humanatlas.io, so they appear in the HRA CloudFront logs with
        an MHU referrer. This page covers production (multiscalehuman.github.io) human requests.
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="EUI Loads" value={fmtCompact(eui?.loads ?? 0)} sub={`${eui?.visitors ?? 0} visitors`} accent="text-purple-500" />
        <StatCard label="CDE Loads" value={fmtCompact(cde?.loads ?? 0)} sub={`${cde?.visitors ?? 0} visitors`} accent="text-pink-500" />
        <StatCard label="API Calls" value={fmtCompact(apiCalls)} sub="apps.humanatlas.io/api/v1" accent="text-indigo-400" />
        <StatCard label="3D Organ Loads" value={fmtCompact(stats.organ_model_loads)} sub={`${organs.length} distinct organs`} />
        <StatCard label="Widget Events" value={fmtCompact(stats.widget_events)} sub="EUI telemetry to HRA /tr" accent="text-fuchsia-500" />
        <StatCard label="Aborted" value={`${pct(aborted, statusTotal)}%`} sub={`${aborted} requests with status 0`} accent="text-amber-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Requests by Type" subtitle="What MHU pages fetch from humanatlas.io">
          <DonutChart
            data={sections.map((d) => ({ name: d.section, value: d.count, color: SECTION_COLORS[d.section] ?? "#71717a" }))}
            unit="requests"
          />
        </ChartCard>
        <ChartCard title="HTTP Status" subtitle="Status 0 = request aborted before a response (e.g. visitor navigated away)">
          <DonutChart
            data={status.map((d) => ({ name: String(d.status), value: d.count, color: STATUS_COLORS[String(d.status)] ?? "#f43f5e" }))}
            unit="requests"
          />
        </ChartCard>
      </div>

      <ChartCard title="HRA API Endpoints" subtitle="apps.humanatlas.io/api/v1 calls made by the embedded EUI">
        <Top404Chart data={endpoints.map((d) => ({ path: d.path.replace("/api/v1/", ""), count: d.count }))} color="#6366f1" label="calls" />
      </ChartCard>

      <ChartCard
        title="3D Reference Organs Loaded"
        subtitle={`Top ${Math.min(TOP_ORGANS, organs.length)} of ${organs.length} .glb models fetched from cdn.humanatlas.io${organs.length > TOP_ORGANS ? ` (${organs.length - TOP_ORGANS} more were each loaded ${organs[TOP_ORGANS].loads === 1 ? "once" : "rarely"})` : ""}`}
      >
        <Top404Chart data={organs.slice(0, TOP_ORGANS).map((d) => ({ path: titleCase(d.organ), count: d.loads }))} color="#a855f7" label="loads" />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="EUI Widget Events" subtitle="Events the embedded EUI sends to the HRA /tr endpoint">
          <EventTypesChart data={widgetEvents} />
        </ChartCard>
        <ChartCard title="Top EUI UI Paths" subtitle="Component path reported with each widget event">
          <Top404Chart data={widgetPaths.map((d) => ({ path: d.path.replace(/^eui\./, ""), count: d.count }))} color="#d946ef" label="events" />
        </ChartCard>
      </div>

      <SectionLabel>Embed Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Organ Preload" dot="bg-purple-500">
          <B>{preload.length}</B> organs are each loaded by about {maxOrganVisitors} visitors. This is the set the EUI
          preloads, not a choice visitors make. Only <B>{onDemand.length}</B> other organs were fetched on demand.
        </InsightCard>
        <InsightCard title="Exploring the Body" dot="bg-fuchsia-500">
          <B>{pct(sceneClicks, widgetEventTotal, 0)}%</B> of EUI widget events are on the 3D scene itself, and{" "}
          <B>{spatial}</B> involve spatial search, so some visitors go past the default view.
        </InsightCard>
        <InsightCard title="Reliability" dot="bg-amber-500">
          <B>{aborted}</B> requests were aborted and <B>{http5xx}</B> returned 5xx. {apiFailed} of these failures are
          API calls, mostly on the data endpoints (tissue-blocks, scene, aggregate-results) that the EUI requests in
          parallel when it starts.
        </InsightCard>
      </div>
    </div>
  );
}
