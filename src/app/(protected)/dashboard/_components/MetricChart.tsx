"use client";

import { useId } from "react";
import type { EffectiveRange } from "@/lib/api/environmentProfileClient";
import type { Metric } from "@/lib/schemas/environmentProfile";
import { METRIC_INFO } from "@/lib/telemetry/metrics";
import { DefaultRangesHint } from "./DefaultRangesHint";
import { seriesStats } from "./metricChartModel";
import { CHART_HEIGHT, MetricChartPlot } from "./MetricChartPlot";
import { MetricChartTable } from "./MetricChartTable";
import type { SeriesState } from "./useMetricSeries";

type Props = {
  metric: Metric;
  state: SeriesState;
  /** The habitat's effective range for this metric (bands); null draws none. */
  range: EffectiveRange | null;
  /** e.g. "last 24 hours". */
  period: string;
  hoverTime: number | null;
  onHover: (time: number | null) => void;
  onRetry: () => void;
};

/** One metric of the Climate History card: header with stats, then the chart or its state. */
export function MetricChart({ metric, state, range, period, hoverTime, onHover, onRetry }: Props) {
  const titleId = useId();
  const { label, unit, decimals } = METRIC_INFO[metric];
  const data = state && "data" in state ? state.data : null;
  const stats = data ? seriesStats(data.points) : null;
  const format = (value: number) => value.toFixed(decimals);

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <div className="flex flex-col gap-x-3 sm:flex-row sm:items-baseline sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h4 id={titleId} className="text-xs font-bold uppercase tracking-wider text-gaia-greenDeep">
            {label} <span className="font-semibold normal-case text-gaia-darkText/50">({unit})</span>
          </h4>
          {stats && (
            <p className="font-mono text-[11px] text-gaia-darkText/70">
              Now <span className="font-semibold text-gaia-darkText">{format(stats.now)}</span>
              {" · "}Min {format(stats.min)}
              {" · "}Max {format(stats.max)}
            </p>
          )}
        </div>
        {range?.source === "default" && <DefaultRangesHint />}
      </div>

      {!state && (
        <div className="w-full animate-pulse rounded-xl bg-gaia-bg" style={{ height: CHART_HEIGHT }} role="status">
          <span className="sr-only">Loading {label} history…</span>
        </div>
      )}

      {state && "error" in state && (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-gaia-alert-critical/30 bg-gaia-alert-critical/5 p-4 text-center" style={{ height: CHART_HEIGHT }} role="alert">
          <p className="text-sm text-gaia-darkText">{state.error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-10 rounded-xl border border-gray-100 bg-white px-4 text-xs font-semibold text-gray-600 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gaia-greenMint"
          >
            Retry
          </button>
        </div>
      )}

      {data && data.points.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl bg-gaia-bg/50 p-4 text-center" style={{ height: CHART_HEIGHT }}>
          <p className="text-sm font-medium text-gaia-greenDeep">No {metric === "VPD" ? label : label.toLowerCase()} readings in this period</p>
          <p className="mt-1 text-xs text-gaia-darkText/60">Try a longer range, or check that the habitat&apos;s sensors are reporting.</p>
        </div>
      )}

      {data && data.points.length > 0 && (
        <>
          <MetricChartPlot
            metric={metric}
            series={data}
            range={range}
            label={`Average ${label} per ${data.bucket} with min–max spread, ${period} (${unit})`}
            hoverTime={hoverTime}
            onHover={onHover}
          />
          <MetricChartTable metric={metric} series={data} />
        </>
      )}
    </section>
  );
}
