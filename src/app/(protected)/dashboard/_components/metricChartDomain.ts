import { scaleLinear } from "d3-scale";
import type { TelemetrySeriesPoint } from "@/lib/api/telemetryClient";
import type { Metric } from "@/lib/schemas/environmentProfile";
import type { Thresholds } from "@/lib/telemetry/bands";

/**
 * Y axis domain per metric (pure). Every domain covers the data's min–max
 * area and, when a range is known, enough of the bands to read them.
 */

/** VPD: headroom above `highMax` so the Critical band stays visible. */
const VPD_CRITICAL_HEADROOM = 1.25;
/** VPD: smallest top, so a flat-zero series without a range still has a scale. */
const VPD_MIN_TOP = 0.5;

/** Humidity: share kept above the highest value before rounding to a nice top. */
const HUMIDITY_HEADROOM = 0.05;
/** Humidity: smallest top (%), for a flat-zero series without a range. */
const HUMIDITY_MIN_TOP = 10;
/** Humidity never goes above 100%. */
const HUMIDITY_MAX_TOP = 100;

/** Temperature: padding on each side, as a share of the span. */
const TEMPERATURE_PADDING = 0.1;
/** Temperature: smallest padding (°C), so a flat series still has a scale. */
const TEMPERATURE_MIN_PADDING = 1;

type Domain = [number, number];
type Points = readonly Pick<TelemetrySeriesPoint, "min" | "max">[];

const roundUpHalf = (value: number) => Math.ceil(value * 2) / 2;
const highestMax = (points: Points) => Math.max(0, ...points.map((p) => p.max));
const niceDomain = (domain: Domain) => scaleLinear().domain(domain).nice().domain() as Domain;

/**
 * VPD top: the highest `max`, or `highMax` plus headroom (whichever is
 * larger), rounded up to 0.5 kPa.
 */
export function vpdTop(points: Points, range: Thresholds | null): number {
  const bandsTop = range ? range.highMax * VPD_CRITICAL_HEADROOM : 0;
  return Math.max(VPD_MIN_TOP, roundUpHalf(highestMax(points)), roundUpHalf(bandsTop));
}

/** Humidity top: a nice value above max(data max, `highMax`), at most 100%. */
export function humidityTop(points: Points, range: Thresholds | null): number {
  const highest = Math.max(highestMax(points), range?.highMax ?? 0);
  const padded = Math.max(HUMIDITY_MIN_TOP, highest * (1 + HUMIDITY_HEADROOM));
  return Math.min(HUMIDITY_MAX_TOP, niceDomain([0, padded])[1]);
}

/**
 * Temperature domain: not zero-based. The padded
 * [min(data min, `lowMin`), max(data max, `highMax`)] span, made nice.
 */
export function temperatureDomain(points: Points, range: Thresholds | null): Domain {
  const lows = points.map((p) => p.min);
  const highs = points.map((p) => p.max);
  if (range) {
    lows.push(range.lowMin);
    highs.push(range.highMax);
  }
  if (lows.length === 0) return [0, 1];
  const low = Math.min(...lows);
  const high = Math.max(...highs);
  const pad = Math.max((high - low) * TEMPERATURE_PADDING, TEMPERATURE_MIN_PADDING);
  return niceDomain([low - pad, high + pad]);
}

const Y_DOMAIN: Record<Metric, (points: Points, range: Thresholds | null) => Domain> = {
  VPD: (points, range) => [0, vpdTop(points, range)],
  HUMIDITY: (points, range) => [0, humidityTop(points, range)],
  TEMPERATURE: temperatureDomain,
};

/** Y axis domain `[bottom, top]` for `metric`. */
export function yDomain(metric: Metric, points: Points, range: Thresholds | null): Domain {
  return Y_DOMAIN[metric](points, range);
}
