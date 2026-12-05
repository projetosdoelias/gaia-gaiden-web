import type { TelemetryBucket } from "@/lib/api/telemetryClient";
import { formatBucketLabel } from "@/lib/format/date";
import type { Metric } from "@/lib/schemas/environmentProfile";
import { METRIC_INFO } from "@/lib/telemetry/metrics";
import type { PlotPoint } from "./metricChartModel";

/** Tooltip width (px); used to keep the box inside the chart. */
export const TOOLTIP_WIDTH = 160;

type Props = {
  metric: Metric;
  point: PlotPoint;
  bucket: TelemetryBucket;
  timeZone: string;
  /** Left offset (px) inside the chart wrapper, already clamped. */
  left: number;
};

/** Hover/focus details for one bucket: avg, min, max and reading count. */
export function MetricChartTooltip({ metric, point, bucket, timeZone, left }: Props) {
  const { unit, decimals } = METRIC_INFO[metric];
  const format = (value: number) => `${value.toFixed(decimals)} ${unit}`;
  return (
    <div
      className="pointer-events-none absolute top-1 z-10 rounded-xl border border-gray-100 bg-white p-3 text-xs shadow-md"
      style={{ left, width: TOOLTIP_WIDTH }}
      aria-hidden="true"
    >
      <p className="mb-1.5 font-semibold text-gaia-greenDeep">
        {formatBucketLabel(point.bucketStart, bucket, timeZone)}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-gaia-darkText/80">
        <dt>Average</dt>
        <dd className="text-right font-semibold text-gaia-darkText">{format(point.avg)}</dd>
        <dt>Min</dt>
        <dd className="text-right">{format(point.min)}</dd>
        <dt>Max</dt>
        <dd className="text-right">{format(point.max)}</dd>
        <dt>Readings</dt>
        <dd className="text-right">{point.count}</dd>
      </dl>
    </div>
  );
}
