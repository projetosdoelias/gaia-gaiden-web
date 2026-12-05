"use client";

import { useCallback, useState } from "react";
import type { EffectiveRange } from "@/lib/api/environmentProfileClient";
import type { Metric } from "@/lib/schemas/environmentProfile";
import { SERIES_RANGES, type SeriesRange } from "@/lib/schemas/telemetry";
import { findRange } from "@/lib/telemetry/bands";
import { MetricChart } from "./MetricChart";
import { useMetricSeries } from "./useMetricSeries";

const RANGE_LABELS: Record<SeriesRange, { button: string; period: string }> = {
  "24h": { button: "24h", period: "last 24 hours" },
  "7d": { button: "7 days", period: "last 7 days" },
  "30d": { button: "30 days", period: "last 30 days" },
};

/**
 * Hovered time shared by the three charts. `source` is the chart that set it,
 * so a blur/leave on one chart never clears a hover started on another
 * (pointerdown on chart B fires before chart A loses focus). `key` ties it to
 * the current habitat/range, so it resets when they change.
 */
type Hover = { key: string; time: number; source: Metric };

type Props = {
  habitatId: number;
  /** The habitat's effective ranges (bands per metric). */
  ranges: readonly EffectiveRange[] | null | undefined;
  /** Bump to refetch (e.g. the dashboard's Refresh button). */
  refreshKey?: number;
};

/** Climate History card: one range selector and stacked temperature, humidity and VPD charts. */
export function ClimateHistory({ habitatId, ranges, refreshKey = 0 }: Props) {
  const [range, setRange] = useState<SeriesRange>("24h");
  const [hover, setHover] = useState<Hover | null>(null);

  // One request per metric, in parallel; each retries on its own.
  const temperature = useMetricSeries(habitatId, "TEMPERATURE", range, refreshKey);
  const humidity = useMetricSeries(habitatId, "HUMIDITY", range, refreshKey);
  const vpd = useMetricSeries(habitatId, "VPD", range, refreshKey);
  const charts = [
    { metric: "TEMPERATURE", series: temperature },
    { metric: "HUMIDITY", series: humidity },
    { metric: "VPD", series: vpd },
  ] as const;

  const hoverKey = `${habitatId}|${range}|${refreshKey}`;
  const hoverTime = hover?.key === hoverKey ? hover.time : null;

  const onHover = useCallback(
    (source: Metric, time: number | null) =>
      setHover((previous) => {
        if (time !== null) return { key: hoverKey, time, source };
        return previous?.source === source ? null : previous;
      }),
    [hoverKey],
  );

  const period = RANGE_LABELS[range].period;

  return (
    <section className="space-y-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="climate-history-title">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id="climate-history-title" className="text-sm font-bold uppercase tracking-wider text-gaia-greenDeep">
            Climate History
          </h3>
          <p className="text-xs text-gaia-darkText/60">Average with min–max spread, {period}</p>
        </div>
        <div role="group" aria-label="Time range" className="flex self-start rounded-lg bg-gaia-bg p-1 text-xs font-medium text-gaia-darkText/70 sm:self-auto">
          {SERIES_RANGES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === range}
              onClick={() => setRange(option)}
              className={`min-h-10 rounded-md px-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gaia-greenMint ${
                option === range ? "bg-white font-bold text-gaia-greenDeep shadow-2xs" : "hover:text-gaia-greenDeep"
              }`}
            >
              {RANGE_LABELS[option].button}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {charts.map(({ metric, series }) => (
          <MetricChart
            key={metric}
            metric={metric}
            state={series.state}
            range={findRange(ranges, metric)}
            period={period}
            hoverTime={hoverTime}
            onHover={(time) => onHover(metric, time)}
            onRetry={series.retry}
          />
        ))}
      </div>
    </section>
  );
}
