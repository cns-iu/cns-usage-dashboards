import StatCard from "../../components/StatCard";
import ChartCard from "../../components/ChartCard";
import EventTypesChart from "../../components/charts/EventTypesChart";
import Top404Chart from "../../components/charts/Top404Chart";
import SessionDepthChart from "../../components/charts/SessionDepthChart";
import InsightCard, { B, NoteBanner, PageHeader, SectionLabel } from "../../components/InsightCard";
import { ENV_COLORS, fmtDay, pct, shortPath } from "../format";

import metadata from "../../../public/data/mhu/mhu_data_metadata.json";
import stats from "../../../public/data/mhu/mhu_stats.json";
import eventTypes from "../../../public/data/mhu/mhu_tel_event_types.json";
import uiPaths from "../../../public/data/mhu/mhu_tel_ui_paths.json";
import sessions from "../../../public/data/mhu/mhu_tel_sessions.json";
import errors from "../../../public/data/mhu/mhu_tel_errors.json";

const clicks = eventTypes.find((d) => d.event_full === "statistics:click")?.count ?? 0;
const clickPaths = uiPaths.reduce((s, d) => s + d.count, 0);
const cookieClicks = uiPaths.filter((d) => d.path.includes("cookie-")).reduce((s, d) => s + d.count, 0);
const bodyClicks = uiPaths.find((d) => d.path === "multiscalehuman")?.count ?? 0;
const deepSessions = sessions.filter((d) => d.depth !== "1 event").reduce((s, d) => s + d.sessions, 0);
const totalSessions = sessions.reduce((s, d) => s + d.sessions, 0);

// Production first, then other environments; count order within each.
const sortedErrors = [...errors].sort((a, b) => Number(b.env === "Production") - Number(a.env === "Production") || b.count - a.count);
const prodErrors = errors.filter((d) => d.env === "Production");
const devErrors = errors.filter((d) => d.env !== "Production").reduce((s, d) => s + d.count, 0);
const scriptErrors = prodErrors.filter((d) => d.kind === "Cross-origin script error").reduce((s, d) => s + d.count, 0);
const apiErrors = prodErrors.filter((d) => d.kind === "HRA API request failed");
const apiErrorCount = apiErrors.reduce((s, d) => s + d.count, 0);

export default function MHUInteractionsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Interactions">
        MHU&apos;s own telemetry, sent to <code>/tr-mhu</code> (production and Netlify previews) and{" "}
        <code>/tr-mhu-dev</code> (localhost) on the CNS CloudFront distribution. Each event carries a session id,
        an <code>event</code> of the form <code>category:type</code>, and a UI path. Charts show production events
        only. The error table lists every environment.
      </PageHeader>

      <NoteBanner>
        Telemetry starts on <B>{fmtDay(metadata.telemetry_first_date)}</B> and has only {stats.tel_events_all_env}{" "}
        human events so far ({stats.tel_events} in production). Treat these charts as early signals.
      </NoteBanner>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Events" value={String(stats.tel_events)} sub={`${pct(clicks, stats.tel_events, 0)}% clicks`} accent="text-pink-500" />
        <StatCard label="Sessions" value={String(stats.tel_sessions)} sub="distinct sessionId" />
        <StatCard label="Events / Session" value={(stats.tel_events / Math.max(stats.tel_sessions, 1)).toFixed(1)} sub="mean depth" />
        <StatCard label="Errors" value={String(stats.tel_errors)} sub="necessary:error in production" accent="text-rose-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Event Types" subtitle="Production events by type (category shown in table below)">
          <EventTypesChart data={eventTypes.map((d) => ({ event: d.event, count: d.count }))} />
        </ChartCard>
        <ChartCard title="Session Depth" subtitle="Production telemetry events per session">
          <SessionDepthChart data={sessions} />
        </ChartCard>
      </div>

      <ChartCard title="Clicked UI Paths" subtitle="statistics:click events by component path (multiscalehuman. prefix removed)">
        <Top404Chart data={uiPaths.map((d) => ({ path: shortPath(d.path), count: d.count }))} color="#ec4899" label="clicks" />
      </ChartCard>

      <ChartCard title="Reported Errors" subtitle="necessary:error events across all environments (production first), grouped by error kind and message">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-2 pr-3 font-medium">Env</th>
                <th className="py-2 pr-3 font-medium">Kind</th>
                <th className="py-2 pr-3 font-medium">Detail</th>
                <th className="py-2 pr-3 font-medium text-right">Status</th>
                <th className="py-2 font-medium text-right">Count</th>
              </tr>
            </thead>
            <tbody>
              {sortedErrors.map((e, i) => (
                <tr key={i} className="border-b border-zinc-100 dark:border-zinc-800/60 align-top">
                  <td className="py-2 pr-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: ENV_COLORS[e.env] ?? "#71717a" }} />
                      {e.env}
                    </span>
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap text-zinc-700 dark:text-zinc-300">{e.kind}</td>
                  <td className="py-2 pr-3 font-mono text-xs text-zinc-600 dark:text-zinc-400 break-all">{e.detail}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{e.status || "–"}</td>
                  <td className="py-2 text-right tabular-nums font-medium">{e.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <SectionLabel>Interaction Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Cookie Banner Dominates" dot="bg-pink-500">
          <B>{pct(cookieClicks, clickPaths, 0)}%</B> of tracked clicks are on the cookie banner or modal. The other{" "}
          {bodyClicks} carry only the root path <code>multiscalehuman</code>, so content components need their own
          telemetry paths before clicks can be attributed.
        </InsightCard>
        <InsightCard title="Mostly Single-Event Sessions" dot="bg-violet-500">
          Only <B>{deepSessions}</B> of {totalSessions} sessions sent more than one event. Most sessions record one
          click (often the consent choice) and nothing after it.
        </InsightCard>
        <InsightCard title="Production Errors" dot="bg-rose-500">
          <B>{scriptErrors}</B> production errors are opaque cross-origin <code>Script error.</code> events.{" "}
          <B>{apiErrorCount}</B> are failed HRA API calls ({apiErrors.map((d) => d.url.replace(/^https?:\/\//, "")).join(", ")}
          ). The remaining {devErrors} errors come from local dev and previews.
        </InsightCard>
      </div>
    </div>
  );
}
