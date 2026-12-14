"use client";

import { useMemo } from "react";
import ThemedEChart from "../ThemedEChart";
import { tooltipStyle, axisStyle, formatMonth, multiTooltip } from "../../lib/chartTheme";

export interface TrendSeries {
  key: string;
  name: string;
  color: string;
}

interface Props {
  data: Record<string, string | number>[];
  series: TrendSeries[];
  xKey?: string;
  /** "month" expects YYYY-MM, "week" expects YYYY-MM-DD */
  xFormat?: "month" | "week" | "raw";
  kind?: "line" | "area" | "bar";
  stacked?: boolean;
  height?: number;
}

function fmtWeek(d: string): string {
  const [, m, day] = d.split("-");
  const names = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${parseInt(day)} ${names[parseInt(m) - 1]}`;
}

/** Generic multi-series time chart used across the WPP dashboard. */
export default function WPPTrendChart({
  data,
  series,
  xKey = "month_year",
  xFormat = "month",
  kind = "area",
  stacked = true,
  height = 320,
}: Props) {
  const labels = useMemo(
    () =>
      data.map((d) => {
        const v = String(d[xKey]);
        return xFormat === "month" ? formatMonth(v) : xFormat === "week" ? fmtWeek(v) : v;
      }),
    [data, xKey, xFormat],
  );

  const option = {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      ...tooltipStyle,
      formatter: (params: { color: string; seriesName: string; value: number; axisValue?: string }[]) =>
        multiTooltip(params),
    },
    legend: {
      top: 0,
      textStyle: { color: "#a1a1aa", fontSize: 11 },
      itemWidth: 10,
      itemHeight: 10,
      icon: "circle",
    },
    grid: { top: 36, left: 12, right: 16, bottom: 8, containLabel: true },
    xAxis: {
      type: "category" as const,
      data: labels,
      boundaryGap: kind === "bar",
      ...axisStyle,
      // Category labels (e.g. organ systems) must all show; rotate to fit.
      axisLabel: xFormat === "raw"
        ? { color: "#71717a", fontSize: 11, interval: 0, rotate: 35 }
        : axisStyle.axisLabel,
    },
    yAxis: {
      type: "value" as const,
      ...axisStyle,
      axisLabel: {
        color: "#71717a",
        fontSize: 11,
        formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${v}`),
      },
    },
    series: series.map((s) => ({
      name: s.name,
      type: kind === "bar" ? "bar" : "line",
      stack: stacked ? "total" : undefined,
      smooth: kind !== "bar",
      symbol: "none",
      data: data.map((d) => Number(d[s.key] ?? 0)),
      itemStyle: { color: s.color, borderRadius: kind === "bar" && !stacked ? [4, 4, 0, 0] : 0 },
      lineStyle: { color: s.color, width: 2 },
      areaStyle: kind === "area" ? { color: s.color, opacity: stacked ? 0.35 : 0.12 } : undefined,
      barMaxWidth: 36,
    })),
  };

  return <ThemedEChart option={option} style={{ height: `${height}px`, width: "100%" }} opts={{ renderer: "canvas" }} />;
}
