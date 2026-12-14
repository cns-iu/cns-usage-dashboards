import StatCard from "../../components/StatCard";
import ChartCard from "../../components/ChartCard";
import BotTrendChart from "../../components/charts/BotTrendChart";
import CNSHourlyChart from "../../components/charts/CNSHourlyChart";
import CNSDowChart from "../../components/charts/CNSDowChart";
import MonthlyUniqueUsersChart from "../../components/charts/MonthlyUniqueUsersChart";
import DonutChart from "../../components/charts/DonutChart";
import WPPTrendChart from "../../components/charts/WPPTrendChart";
import InsightCard, { B, PageHeader, SectionLabel } from "../../components/InsightCard";
import { fmtCompact, fmtMonthLong, pct } from "../format";

import weeklyVisits from "../../../public/data/wpp/wpp_weekly_visits.json";
import botTrend from "../../../public/data/wpp/wpp_bot_trend.json";
import trafficTypes from "../../../public/data/wpp/wpp_traffic_types.json";
import hourly from "../../../public/data/wpp/wpp_hourly_traffic.json";
import dow from "../../../public/data/wpp/wpp_traffic_by_dow.json";
import monthlyUsers from "../../../public/data/wpp/wpp_monthly_unique_users.json";
import hosts from "../../../public/data/wpp/wpp_host_breakdown.json";

const total = trafficTypes.reduce((s, d) => s + d.count, 0);
const bot = trafficTypes.find((d) => d.type === "Bot")?.count ?? 0;
const ai = trafficTypes.find((d) => d.type === "AI-Assistant / Bot")?.count ?? 0;

const fullUsers = monthlyUsers.slice(1, -1);
const peakUsers = fullUsers.reduce((mx, d) => (d.unique_sessions > mx.unique_sessions ? d : mx), fullUsers[0]);
const firstUsers = fullUsers[0];

const peakWeek = weeklyVisits.reduce((mx, d) => (d.human > mx.human ? d : mx), weeklyVisits[0]);

const peakHour = hourly.reduce((mx, d) => (d.count > mx.count ? d : mx), hourly[0]);
const dowTotal = dow.reduce((s, d) => s + d.visits, 0);
const weekday = dow.filter((d) => d.dow_num >= 1 && d.dow_num <= 5).reduce((s, d) => s + d.visits, 0);

// Hosts: group raw cloudfront aliases vs custom domains
const aliasTotal = hosts.filter((d) => d.is_cloudfront_alias).reduce((s, d) => s + d.count, 0);
const hostTotals = Object.entries(
  hosts.reduce<Record<string, number>>((acc, d) => {
    acc[d.host] = (acc[d.host] ?? 0) + d.count;
    return acc;
  }, {}),
).sort((a, b) => b[1] - a[1]);
const HOST_COLORS = ["#14b8a6", "#0ea5e9", "#6366f1", "#f59e0b", "#5eead4", "#7dd3fc", "#a5b4fc", "#fcd34d"];

export default function WPPTrafficPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Traffic Trends">
        Weekly and monthly traffic for all wholepersonphysiome.org hosts, with bot/AI breakdowns, unique visitors,
        and time-of-day patterns. Hour, weekday and visitor charts use human traffic with scanners removed.
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Peak Week" value={peakWeek.week} sub={`${fmtCompact(peakWeek.human)} human requests`} accent="text-teal-500" />
        <StatCard label="Peak Visitors" value={fmtCompact(peakUsers.unique_sessions)} sub={fmtMonthLong(peakUsers.month_year)} />
        <StatCard label="Bot Rate" value={`${pct(bot, total)}%`} sub={`${fmtCompact(bot)} requests`} accent="text-rose-400" />
        <StatCard label="AI Bot Rate" value={`${pct(ai, total)}%`} sub={`${fmtCompact(ai)} requests`} accent="text-amber-400" />
      </div>

      <ChartCard title="Weekly Requests" subtitle="Stacked human / bot / AI-bot requests per week (week starting Monday)" badge="Weekly"
        badgeColor="bg-teal-500/10 text-teal-500 border-teal-500/20">
        <WPPTrendChart
          data={weeklyVisits}
          xKey="week"
          xFormat="week"
          kind="bar"
          series={[
            { key: "human", name: "Human", color: "#14b8a6" },
            { key: "bot", name: "Bot", color: "#f43f5e" },
            { key: "ai_bot", name: "AI Bot", color: "#f59e0b" },
          ]}
        />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Monthly Unique Visitors" subtitle="Distinct anon_id per month (human, probes excluded)">
          <MonthlyUniqueUsersChart data={monthlyUsers} />
        </ChartCard>
        <ChartCard title="Bot vs Human Trend" subtitle="Traffic composition by month">
          <BotTrendChart data={botTrend} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Traffic by Hour (UTC)" subtitle={`Peak hour: ${peakHour.hour}:00 UTC`}>
          <CNSHourlyChart data={hourly} />
        </ChartCard>
        <ChartCard title="Traffic by Day of Week" subtitle={`${pct(weekday, dowTotal)}% of human traffic falls on weekdays`}>
          <CNSDowChart data={dow} />
        </ChartCard>
      </div>

      <ChartCard title="Requests by Host" subtitle={`${pct(aliasTotal, total)}% of requests hit a raw *.cloudfront.net alias instead of a wholepersonphysiome.org domain`}>
        <DonutChart
          data={hostTotals.map(([host, value], i) => ({ name: host, value, color: HOST_COLORS[i % HOST_COLORS.length] }))}
          unit="requests"
          height={320}
        />
      </ChartCard>

      <SectionLabel>Traffic Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Audience Growth" dot="bg-teal-500">
          Monthly unique visitors grew from <B>{fmtCompact(firstUsers.unique_sessions)}</B> in{" "}
          {fmtMonthLong(firstUsers.month_year)} to <B>{fmtCompact(peakUsers.unique_sessions)}</B> in{" "}
          {fmtMonthLong(peakUsers.month_year)}.
        </InsightCard>
        <InsightCard title="Low Bot Share" dot="bg-rose-500">
          Bots and AI crawlers make up only <B>{pct(bot + ai, total)}%</B> of WPP requests, well below the ~20% seen on
          HRA and CNS. Much automated traffic is instead labelled human (see Errors + Security).
        </InsightCard>
        <InsightCard title="Alias Exposure" dot="bg-sky-500">
          <B>{fmtCompact(aliasTotal)}</B> requests went straight to CloudFront distribution hostnames. These are mostly
          scanners enumerating distributions rather than real visitors.
        </InsightCard>
      </div>
    </div>
  );
}
