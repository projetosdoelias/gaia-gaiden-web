import type { TelemetrySeriesResponse } from "@/lib/api/telemetryClient";
import { formatBucketLabel } from "@/lib/format/date";
import type { Metric } from "@/lib/schemas/environmentProfile";
import { METRIC_INFO } from "@/lib/telemetry/metrics";

type Props = { metric: Metric; series: TelemetrySeriesResponse };

/** Screen-reader table with every point of the chart. */
export function MetricChartTable({ metric, series }: Props) {
  const { label, unit, decimals } = METRIC_INFO[metric];
  return (
    <table className="sr-only">
      <caption>
        {label} per {series.bucket} ({unit})
      </caption>
      <thead>
        <tr>
          <th scope="col">Time</th>
          <th scope="col">Average</th>
          <th scope="col">Min</th>
          <th scope="col">Max</th>
          <th scope="col">Readings</th>
        </tr>
      </thead>
      <tbody>
        {series.points.map((p) => (
          <tr key={p.bucketStart}>
            <th scope="row">{formatBucketLabel(p.bucketStart, series.bucket, series.tz)}</th>
            <td>{p.avg.toFixed(decimals)}</td>
            <td>{p.min.toFixed(decimals)}</td>
            <td>{p.max.toFixed(decimals)}</td>
            <td>{p.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
