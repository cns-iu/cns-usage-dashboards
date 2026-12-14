import StatCard from "../../components/StatCard";
import ChartCard from "../../components/ChartCard";
import TopPagesChart from "../../components/charts/TopPagesChart";
import Top404Chart from "../../components/charts/Top404Chart";
import PDFTrendChart from "../../components/charts/PDFTrendChart";
import WPPTrendChart from "../../components/charts/WPPTrendChart";
import DonutChart from "../../components/charts/DonutChart";
import InsightCard, { B, PageHeader, SectionLabel } from "../../components/InsightCard";
import { SECTION_COLORS, fmtCompact, pct, titleCase } from "../format";

import topPages from "../../../public/data/wpp/wpp_top_pages.json";
import contentYaml from "../../../public/data/wpp/wpp_portal_content_yaml.json";
import organSystems from "../../../public/data/wpp/wpp_kg_organ_systems.json";
import kgResources from "../../../public/data/wpp/wpp_kg_resources.json";
import kgMonthly from "../../../public/data/wpp/wpp_kg_monthly.json";
import dataProducts from "../../../public/data/wpp/wpp_data_products.json";
import dpMonthly from "../../../public/data/wpp/wpp_data_products_monthly.json";
import sectionMonthly from "../../../public/data/wpp/wpp_section_monthly.json";

const dpTotal = dataProducts.reduce((s, d) => s + d.downloads, 0);
const csvTotal = dataProducts.filter((d) => d.type === "CSV report").reduce((s, d) => s + d.downloads, 0);
const dpByType = Object.entries(
  dataProducts.reduce<Record<string, number>>((acc, d) => {
    acc[d.type] = (acc[d.type] ?? 0) + d.downloads;
    return acc;
  }, {}),
).sort((a, b) => b[1] - a[1]);
const TYPE_COLORS: Record<string, string> = {
  "CSV report": "#f59e0b",
  "Markdown doc": "#14b8a6",
  "Visualization page": "#6366f1",
  "Vega-Lite spec": "#a855f7",
  Image: "#0ea5e9",
  "Directory index": "#71717a",
  Other: "#a1a1aa",
};

const topOrgan = organSystems[0];
const organLatest = organSystems.reduce((s, d) => s + d.latest, 0);
const organDraft = organSystems.reduce((s, d) => s + d.draft, 0);

const SECTION_SERIES = ["Portal Pages", "Portal Content (YAML/media)", "KG Datasets", "KG Digital Objects", "Data Products", "Telemetry"]
  .filter((k) => k in (sectionMonthly[0] ?? {}))
  .map((k) => ({ key: k, name: k, color: SECTION_COLORS[k] ?? "#71717a" }));

const shortDp = (p: string) => p.replace(/^\/data-products\//, "") || "/data-products/";
const innerPages = topPages.filter((d) => d.page !== "/");

export default function WPPContentPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Content">
        What people use on WPP: portal pages and their YAML content, knowledge-graph digital objects per organ system,
        and data-product downloads from the CDN. Human traffic only; scanner probes excluded.
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Top Organ System" value={titleCase(topOrgan.organ_system).replace(" System", "")} sub={`${topOrgan.users} users · ${topOrgan.requests} requests`} accent="text-indigo-400" />
        <StatCard label="Organ Systems" value={String(organSystems.length)} sub={`${pct(organDraft, organLatest + organDraft, 0)}% of requests hit draft versions`} />
        <StatCard label="Data-Product Downloads" value={fmtCompact(dpTotal)} sub={`${pct(csvTotal, dpTotal, 0)}% are CSV reports`} accent="text-amber-500" />
        <StatCard label="Inner Portal Pages" value={String(innerPages.length)} sub={`${fmtCompact(innerPages.reduce((s, d) => s + d.visits, 0))} views beyond the homepage`} accent="text-teal-500" />
      </div>

      <ChartCard title="Monthly Usage by Section" subtitle="Human requests per month for each content area">
        <WPPTrendChart data={sectionMonthly} series={SECTION_SERIES} kind="bar" />
      </ChartCard>

      <SectionLabel>Portal</SectionLabel>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Inner Portal Pages" subtitle="Page views excluding the homepage">
          <TopPagesChart data={innerPages} count={15} />
        </ChartCard>
        <ChartCard title="Content YAML Loads" subtitle="/assets/content/<page>-page/data.yaml fetched by the Angular portal (≈ real page renders)">
          <Top404Chart data={contentYaml.map((d) => ({ path: d.page, count: d.loads }))} color="#0d9488" label="loads" />
        </ChartCard>
      </div>

      <SectionLabel>Knowledge Graph</SectionLabel>
      <ChartCard title="Organ-System Digital Objects" subtitle="Requests to kg/purl /wpp/<system>/… split by latest vs draft version">
        <WPPTrendChart
          data={organSystems.map((d) => ({ ...d, label: titleCase(d.organ_system).replace(" System", "") }))}
          xKey="label"
          xFormat="raw"
          kind="bar"
          series={[
            { key: "latest", name: "Latest", color: "#6366f1" },
            { key: "draft", name: "Draft", color: "#a5b4fc" },
          ]}
          height={340}
        />
      </ChartCard>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Top KG / PURL Resources" subtitle="Most-requested files on kg.* and purl.* hosts">
          <Top404Chart data={kgResources} color="#0ea5e9" label="requests" />
        </ChartCard>
        <ChartCard title="KG Requests by Month" subtitle="Datasets (/kg/*), organ-system objects and SPARQL">
          <WPPTrendChart
            data={kgMonthly}
            series={[
              { key: "datasets", name: "KG datasets", color: "#0ea5e9" },
              { key: "digital_objects", name: "Digital objects", color: "#6366f1" },
              { key: "sparql", name: "SPARQL", color: "#a855f7" },
            ]}
          />
        </ChartCard>
      </div>

      <SectionLabel>Data Products (CDN)</SectionLabel>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="Top Data Products" subtitle="Downloads from cdn.wholepersonphysiome.org/data-products" className="lg:col-span-2">
          <Top404Chart data={dataProducts.slice(0, 15).map((d) => ({ path: shortDp(d.path), count: d.downloads }))} color="#f59e0b" label="downloads" />
        </ChartCard>
        <ChartCard title="By File Type" subtitle="Share of data-product downloads">
          <DonutChart data={dpByType.map(([name, value]) => ({ name, value, color: TYPE_COLORS[name] ?? "#71717a" }))} unit="downloads" />
        </ChartCard>
      </div>
      <ChartCard title="Data-Product Downloads by Month" subtitle="Human downloads per month">
        <PDFTrendChart data={dpMonthly} />
      </ChartCard>

      <SectionLabel>Content Insights</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <InsightCard title="Cardiac Leads" dot="bg-indigo-500">
          <B>{titleCase(topOrgan.organ_system)}</B> is the most-viewed organ system, with {topOrgan.users} users, about{" "}
          {(topOrgan.users / (organSystems[1]?.users || 1)).toFixed(1)}× the runner-up.
        </InsightCard>
        <InsightCard title="Drafts Get Read" dot="bg-violet-500">
          <B>{pct(organDraft, organLatest + organDraft, 0)}%</B> of versioned organ-system requests go to <code>draft</code>{" "}
          rather than <code>latest</code>, a sign that collaborators are reviewing work in progress.
        </InsightCard>
        <InsightCard title="Reports Over Visuals" dot="bg-amber-500">
          The growth and temporal-spatial CSV reports are the most-downloaded data products. Visualization pages get
          far fewer hits than the raw CSVs behind them.
        </InsightCard>
      </div>
    </div>
  );
}
