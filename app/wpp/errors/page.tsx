import ChartCard from "../../components/ChartCard";
import StatCard from "../../components/StatCard";
import HTTPStatusChart from "../../components/charts/HTTPStatusChart";
import MonthlyHTTPErrorChart from "../../components/charts/MonthlyHTTPErrorChart";
import CNSErrorRateChart from "../../components/charts/CNSErrorRateChart";
import CNSErrorCategoryChart from "../../components/charts/CNSErrorCategoryChart";
import Top404Chart from "../../components/charts/Top404Chart";
import SecuritySignalsChart from "../../components/charts/SecuritySignalsChart";
import InsightCard, { B, PageHeader, SectionLabel } from "../../components/InsightCard";
import { fmtCompact, fmtMonthLong, pct } from "../format";

import httpStatus from "../../../public/data/wpp/wpp_http_status.json";
import monthlyErrors from "../../../public/data/wpp/wpp_monthly_errors.json";
import errorRate from "../../../public/data/wpp/wpp_monthly_error_rate.json";
import categories from "../../../public/data/wpp/wpp_error_categories.json";
import top404s from "../../../public/data/wpp/wpp_top_404s.json";
import top5xx from "../../../public/data/wpp/wpp_top_5xx.json";
import signals from "../../../public/data/wpp/wpp_security_signals.json";

const total = httpStatus.reduce((s, d) => s + d.count, 0);
const errors = httpStatus.filter((d) => d.status >= 400).reduce((s, d) => s + d.count, 0);
const s5xx = httpStatus.filter((d) => d.status >= 500).reduce((s, d) => s + d.count, 0);
const s0 = httpStatus.find((d) => d.status === 0)?.count ?? 0;
const probeErrors = categories.find((d) => d.category.startsWith("Scanner"))?.count ?? 0;
const signalTotal = signals.reduce((s, d) => s + d.count, 0);
const labelledHuman = signals.reduce((s, d) => s + d.labelled_human, 0);
const mcp = signals.find((d) => d.signal_type === "MCP/SSE endpoint probing");
const worstMonth = errorRate.slice(0, -1).reduce((mx, d) => (d.error_rate > mx.error_rate ? d : mx), errorRate[0]);
const robots404 = top404s.filter((d) => d.path.startsWith("/robots.txt")).reduce((s, d) => s + d.count, 0);
const kg404 = categories.find((d) => d.category === "Missing KG Resources (404)")?.count ?? 0;

export default function WPPErrorsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Errors + Security">
        HTTP status codes, actionable error categories, and scanner activity across all WPP hosts. Most 4xx
        responses on WPP come from automated probing, not from broken links real users hit.
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Error Rate" value={`${pct(errors, total)}%`} sub={`${fmtCompact(errors)} responses ≥ 400`} accent="text-rose-400" />
        <StatCard label="Probe-Driven" value={`${pct(probeErrors, errors, 0)}%`} sub="of errors caused by scanners" accent="text-stone-400" />
        <StatCard label="Server Errors" value={fmtCompact(s5xx)} sub="5xx (mostly 502/504 gateway)" accent="text-red-500" />
        <StatCard label="Aborted (status 0)" value={fmtCompact(s0)} sub="client closed before response" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="HTTP Status Codes" subtitle="All requests">
          <HTTPStatusChart data={httpStatus} />
        </ChartCard>
        <ChartCard title="Error Categories" subtitle="Responses ≥ 400 grouped into actionable buckets">
          <CNSErrorCategoryChart data={categories} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Monthly Errors" subtitle="404 / 403 / 5xx per month (the “500” series counts all 5xx)">
          <MonthlyHTTPErrorChart data={monthlyErrors} />
        </ChartCard>
        <ChartCard title="Monthly Error Rate" subtitle={`Highest full month: ${fmtMonthLong(worstMonth.month_year)} (${worstMonth.error_rate}%)`}>
          <CNSErrorRateChart data={errorRate} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Top 404 Paths" subtitle="Probe paths excluded, so these are candidate real broken links">
          <Top404Chart data={top404s} color="#f59e0b" label="404s" />
        </ChartCard>
        <ChartCard title="Top 5xx Paths" subtitle="Host + path for server/gateway errors (probe paths excluded)">
          <Top404Chart data={top5xx} color="#f43f5e" label="5xx" />
        </ChartCard>
      </div>

      <ChartCard title="Security Signals" subtitle={`${fmtCompact(signalTotal)} scanner requests; ${pct(labelledHuman, signalTotal, 0)}% were labelled “Likely Human” by the UA classifier`}>
        <SecuritySignalsChart data={signals} />
      </ChartCard>

      <SectionLabel>Error + Security Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Classifier Blind Spot" dot="bg-stone-500">
          <B>{pct(labelledHuman, signalTotal, 0)}%</B> of scanner requests pass as “Likely Human”. Unlike CNS/HRA, WPP needs
          path-based probe filtering on top of traffic_type.
        </InsightCard>
        <InsightCard title="MCP Probing" dot="bg-teal-500">
          <B>{fmtCompact(mcp?.count ?? 0)}</B> requests probed <code>/mcp</code>, <code>/sse</code> and{" "}
          <code>/api/mcp</code> on <B>{mcp?.hosts ?? 0}</B> hosts, looking for exposed AI tool servers. All were refused
          (403/405).
        </InsightCard>
        <InsightCard title="Quick Wins" dot="bg-amber-500">
          <B>{fmtCompact(robots404)}</B> 404s are for <code>/robots.txt</code>; adding one would cut noise and guide
          crawlers. KG hosts return <B>{fmtCompact(kg404)}</B> other 404s worth checking for broken links.
        </InsightCard>
      </div>
    </div>
  );
}
