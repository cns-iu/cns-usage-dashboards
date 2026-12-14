import ChartCard from "../../components/ChartCard";
import StatCard from "../../components/StatCard";
import DonutChart from "../../components/charts/DonutChart";
import WorldMapChart from "../../components/charts/WorldMapChart";
import GeoBarChart from "../../components/charts/GeoBarChart";
import GeoBotChart from "../../components/charts/GeoBotChart";
import GeoRegionDonut from "../../components/charts/GeoRegionDonut";
import InsightCard, { B, NoteBanner, PageHeader, SectionLabel } from "../../components/InsightCard";
import { fmtCompact, fmtDay, fmtMonthLong, pct } from "../format";

import metadata from "../../../public/data/wpp/wpp_data_metadata.json";
import geoData from "../../../public/data/wpp/wpp_geo_distribution.json";
import geoBotData from "../../../public/data/wpp/wpp_geo_bot_traffic.json";

const total = geoData.reduce((s, d) => s + d.visits, 0);
const us = geoData.find((d) => d.c_country === "US")?.visits ?? 0;
const second = geoData[1];
const topBotRate = [...geoBotData].sort((a, b) => b.bot_pct - a.bot_pct)[0];

export default function WPPGeoPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Geography">
        Where WPP human traffic comes from, based on CloudFront&apos;s <code>c_country</code> field. Scanner probes are
        excluded.
      </PageHeader>

      <NoteBanner>
        <B>Partial data:</B> country codes are only populated from <B>{fmtDay(metadata.geo_first_date)}</B> (the logs
        start {fmtMonthLong(metadata.first_date.slice(0, 7))}), so these figures cover the last few weeks only and
        are not comparable with the full-period numbers on other pages.
      </NoteBanner>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Countries" value={String(geoData.length)} sub={`since ${fmtDay(metadata.geo_first_date)}`} accent="text-sky-500" />
        <StatCard label="United States" value={`${pct(us, total)}%`} sub={`${fmtCompact(us)} requests`} />
        <StatCard label="#2 Country" value={second?.c_country ?? "–"} sub={`${pct(second?.visits ?? 0, total)}% of requests`} />
        <StatCard label="Highest Bot Rate" value={topBotRate ? `${topBotRate.bot_pct}%` : "–"} sub={topBotRate?.c_country ?? ""} accent="text-rose-400" />
      </div>

      <ChartCard title="World Map" subtitle="Human requests by country">
        <WorldMapChart data={geoData} toolPref={[]} botData={geoBotData} />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Top Countries" subtitle="Human requests">
          <GeoBarChart data={geoData} />
        </ChartCard>
        <ChartCard title="Bot Traffic by Country" subtitle="Countries with >50 requests">
          <GeoBotChart data={geoBotData} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="By Region" subtitle="Human requests grouped by world region">
          <GeoRegionDonut data={geoData} />
        </ChartCard>
        <ChartCard title="US vs International" subtitle="Share of human requests">
          <DonutChart
            data={[
              { name: "United States", value: us, color: "#0ea5e9" },
              { name: "International", value: total - us, color: "#52525b" },
            ]}
            unit="requests"
          />
        </ChartCard>
      </div>

      <SectionLabel>Geography Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <InsightCard title="US-Centred Audience" dot="bg-sky-500">
          The United States accounts for <B>{pct(us, total)}%</B> of human requests in the window with country data,
          in line with WPP&apos;s US research consortium.
        </InsightCard>
        <InsightCard title="Watch the #2 Slot" dot="bg-amber-500">
          <B>{second?.c_country}</B> is second with {pct(second?.visits ?? 0, total)}%. Hong Kong and Singapore often show
          up here because cloud scanners run from there, not because of a real audience.
        </InsightCard>
      </div>
    </div>
  );
}
