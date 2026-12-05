import type { Metric } from "@/lib/schemas/environmentProfile";
import type { SeriesMetric } from "@/lib/schemas/telemetry";

/** Display info per metric (units match telemetry; the API never converts). */
export const METRIC_INFO: Record<
  Metric,
  { label: string; unit: string; step: string; decimals: number }
> = {
  VPD: { label: "VPD", unit: "kPa", step: "0.01", decimals: 2 },
  TEMPERATURE: { label: "Temperature", unit: "°C", step: "0.1", decimals: 1 },
  HUMIDITY: { label: "Humidity", unit: "%", step: "1", decimals: 0 },
};

/** `metric` query value of the series endpoint for each profile metric. */
export const SERIES_METRIC: Record<Metric, SeriesMetric> = {
  VPD: "vpd",
  TEMPERATURE: "temperature",
  HUMIDITY: "humidity",
};

/** e.g. "0.80–1.20 kPa" for the ideal window of a range. */
export function formatIdealWindow(
  metric: Metric,
  range: { idealMin: number; idealMax: number },
): string {
  const { unit, decimals } = METRIC_INFO[metric];
  return `${range.idealMin.toFixed(decimals)}–${range.idealMax.toFixed(decimals)} ${unit}`;
}
