import type { Metric } from "@/lib/schemas/environmentProfile";

/**
 * Display bands for any metric (VPD, temperature, humidity), derived from a
 * habitat's target range. Pure: no React, no hardcoded thresholds.
 *
 * < lowMin Too Low · lowMin..<idealMin Low · idealMin..idealMax Ideal ·
 * >idealMax..highMax High · > highMax Critical.
 */
export type BandLabel = "Too Low" | "Low" | "Ideal" | "High" | "Critical";
export type BandTone = "critical" | "warning" | "ideal";

export type Thresholds = {
  lowMin: number;
  idealMin: number;
  idealMax: number;
  highMax: number;
};

export type Band = {
  label: BandLabel;
  tone: BandTone;
  /** Lower bound; `-Infinity` for Too Low. */
  min: number;
  /** Upper bound; `Infinity` for Critical. */
  max: number;
  /** Whether `max` itself belongs to the band. */
  maxInclusive: boolean;
};

/** The five bands of a range, lowest first. */
export function toBands(range: Thresholds): Band[] {
  return [
    { label: "Too Low", tone: "critical", min: -Infinity, max: range.lowMin, maxInclusive: false },
    { label: "Low", tone: "warning", min: range.lowMin, max: range.idealMin, maxInclusive: false },
    { label: "Ideal", tone: "ideal", min: range.idealMin, max: range.idealMax, maxInclusive: true },
    { label: "High", tone: "warning", min: range.idealMax, max: range.highMax, maxInclusive: true },
    { label: "Critical", tone: "critical", min: range.highMax, max: Infinity, maxInclusive: false },
  ];
}

/** The band `value` falls in for `range`. */
export function getBand(value: number, range: Thresholds): Band {
  const bands = toBands(range);
  return (
    bands.find((band) => (band.maxInclusive ? value <= band.max : value < band.max)) ??
    bands[bands.length - 1]
  );
}

/** The range for `metric` in a list (e.g. a habitat's `effectiveRanges`). */
export function findRange<T extends { metric: Metric }>(
  ranges: readonly T[] | null | undefined,
  metric: Metric,
): T | null {
  return ranges?.find((r) => r.metric === metric) ?? null;
}
