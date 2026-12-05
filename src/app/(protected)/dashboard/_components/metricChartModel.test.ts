import { describe, expect, it } from "vitest";
import type { TelemetrySeriesPoint } from "@/lib/api/telemetryClient";
import {
  MARGIN,
  buildChartModel,
  nearestIndex,
  seriesStats,
  splitAtGaps,
} from "./metricChartModel";

const HOUR = 60 * 60 * 1000;
const range = { lowMin: 0.4, idealMin: 0.8, idealMax: 1.2, highMax: 1.6 };
const start = Date.parse("2026-11-18T15:00:00.000Z");

function point(
  hoursFromStart: number,
  avg = 1,
  max = avg,
  min = avg,
): TelemetrySeriesPoint {
  return {
    bucketStart: new Date(start + hoursFromStart * HOUR).toISOString(),
    avg,
    min,
    max,
    count: 12,
  };
}

function series(points: TelemetrySeriesPoint[], bucket: "hour" | "day" = "hour") {
  return {
    points,
    bucket,
    tz: "America/Sao_Paulo",
    from: new Date(start).toISOString(),
    to: new Date(start + 24 * HOUR).toISOString(),
  };
}

describe("splitAtGaps", () => {
  it("keeps consecutive buckets together and splits at a gap", () => {
    const pts = [0, 1, 2, 5, 6].map((h) => ({ time: start + h * HOUR }));
    expect(splitAtGaps(pts, "hour").map((run) => run.length)).toEqual([3, 2]);
  });

  it("tolerates a 25h day around DST", () => {
    const pts = [0, 25].map((h) => ({ time: start + h * HOUR }));
    expect(splitAtGaps(pts, "day")).toHaveLength(1);
  });
});

describe("nearestIndex", () => {
  const pts = [0, 1, 4].map((h) => ({ time: start + h * HOUR }));

  it("picks the closest point", () => {
    expect(nearestIndex(pts, start + 1.4 * HOUR)).toBe(1);
    expect(nearestIndex(pts, start + 3 * HOUR)).toBe(2);
  });

  it("returns -1 for no points", () => {
    expect(nearestIndex([], start)).toBe(-1);
  });
});

describe("seriesStats", () => {
  it("returns the latest average and the period's min and max", () => {
    expect(seriesStats([point(0, 1, 1.4, 0.6), point(1, 1.2, 1.3, 0.9)])).toEqual({
      now: 1.2,
      min: 0.6,
      max: 1.4,
    });
  });

  it("returns null without points", () => {
    expect(seriesStats([])).toBeNull();
  });
});

describe("buildChartModel", () => {
  const width = 600;
  const height = 256;

  it("returns null with no points or no width", () => {
    expect(buildChartModel(series([]), "VPD", range, width, height)).toBeNull();
    expect(buildChartModel(series([point(0)]), "VPD", range, 0, height)).toBeNull();
  });

  it("draws a single point inside the plot", () => {
    const model = buildChartModel(series([point(12)]), "VPD", range, width, height)!;
    expect(model.points).toHaveLength(1);
    expect(model.points[0].x).toBeGreaterThan(0);
    expect(model.points[0].x).toBeLessThan(model.innerWidth);
    expect(model.segments).toHaveLength(1);
  });

  it("splits the line at data gaps", () => {
    const model = buildChartModel(
      series([point(0), point(1), point(8), point(9)]), "VPD", range,
      width,
      height,
    )!;
    expect(model.segments).toHaveLength(2);
    expect(model.areas).toHaveLength(2);
  });

  it("draws the min–max area between each point's min and max", () => {
    const model = buildChartModel(
      series([point(0, 1, 1.5, 0.5), point(1, 1, 1.5, 0.5)]),
      "VPD",
      range,
      width,
      height,
    )!;
    const inner = height - MARGIN.top - MARGIN.bottom;
    const yOf = (kpa: number) => inner - (kpa / 2) * inner;
    const [first] = model.points;
    expect(first.yMax).toBeCloseTo(yOf(1.5));
    expect(first.yMin).toBeCloseTo(yOf(0.5));
    expect(first.y).toBeCloseTo(yOf(1));

    const [d] = model.areas;
    expect(d.startsWith("M")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    // Upper edge runs along yMax, lower edge back along yMin.
    const ys = [...d.matchAll(/-?\d+(?:\.\d+)?,(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeCloseTo(first.yMax);
    expect(Math.max(...ys)).toBeCloseTo(first.yMin);
  });

  it("clips bands to a domain that does not start at zero", () => {
    const temp = { lowMin: 15, idealMin: 20, idealMax: 26, highMax: 30 };
    const model = buildChartModel(series([point(0, 24, 25, 23)]), "TEMPERATURE", temp, width, height)!;
    const inner = height - MARGIN.top - MARGIN.bottom;
    const tooLow = model.bands.find((b) => b.label === "Too Low")!;
    expect(tooLow.y + tooLow.height).toBeCloseTo(inner);
    expect(tooLow.height).toBeGreaterThan(0);
    const critical = model.bands.find((b) => b.label === "Critical")!;
    expect(critical.y).toBeCloseTo(0);
  });

  it("labels y ticks with the precision of their step", () => {
    const vpd = buildChartModel(series([point(0)]), "VPD", range, width, height)!;
    expect(vpd.yTicks.map((t) => t.label)).toContain("0.5");
    const humidity = buildChartModel(
      series([point(0, 60)]),
      "HUMIDITY",
      { lowMin: 40, idealMin: 50, idealMax: 70, highMax: 80 },
      width,
      height,
    )!;
    humidity.yTicks.forEach((t) => expect(t.label).toMatch(/^\d+$/));
  });

  it("stacks the bands at 0.4 / 0.8 / 1.2 / 1.6 kPa over [0, 2]", () => {
    const model = buildChartModel(series([point(0)]), "VPD", range, width, height)!;
    const inner = height - MARGIN.top - MARGIN.bottom;
    const yOf = (kpa: number) => inner - (kpa / 2) * inner;

    expect(model.bands.map((b) => b.label)).toEqual([
      "Too Low",
      "Low",
      "Ideal",
      "High",
      "Critical",
    ]);
    const edges = [0, 0.4, 0.8, 1.2, 1.6, 2];
    model.bands.forEach((band, i) => {
      expect(band.y + band.height).toBeCloseTo(yOf(edges[i]));
      expect(band.y).toBeCloseTo(yOf(edges[i + 1]));
    });
  });

  it("draws the bands of a custom range and clips them to the axis", () => {
    const custom = { lowMin: 0.5, idealMin: 0.9, idealMax: 1.3, highMax: 1.7 };
    const model = buildChartModel(series([point(0)]), "VPD", custom, width, height)!;
    const inner = height - MARGIN.top - MARGIN.bottom;
    // top = ceil(1.7 × 1.25 × 2) / 2 = 2.5 kPa
    const yOf = (kpa: number) => inner - (kpa / 2.5) * inner;
    const ideal = model.bands.find((b) => b.label === "Ideal")!;
    expect(ideal.y).toBeCloseTo(yOf(1.3));
    expect(ideal.y + ideal.height).toBeCloseTo(yOf(0.9));
    const critical = model.bands.find((b) => b.label === "Critical")!;
    expect(critical.y).toBeCloseTo(0);
    const tooLow = model.bands.find((b) => b.label === "Too Low")!;
    expect(tooLow.y + tooLow.height).toBeCloseTo(inner);
  });

  it("draws no bands without a range", () => {
    expect(buildChartModel(series([point(0)]), "VPD", null, width, height)!.bands).toEqual([]);
  });

  it("labels hourly ticks as HH:mm and daily ticks as dates", () => {
    const hourly = buildChartModel(series([point(0)]), "VPD", range, width, height)!;
    expect(hourly.xTicks.length).toBeGreaterThan(1);
    hourly.xTicks.forEach((t) => expect(t.label).toMatch(/^\d{2}:\d{2}$/));

    const daily = buildChartModel(
      { ...series([point(0)], "day"), to: new Date(start + 7 * 24 * HOUR).toISOString() },
      "VPD",
      range,
      width,
      height,
    )!;
    daily.xTicks.forEach((t) => expect(t.label).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/));
  });

  it.each([600, 900, 1400])("never repeats a date on a 7-day chart %ipx wide", (w) => {
    const model = buildChartModel(
      { ...series([point(0)], "day"), to: new Date(start + 7 * 24 * HOUR).toISOString() },
      "VPD",
      range,
      w,
      height,
    )!;
    const labels = model.xTicks.map((t) => t.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.length).toBeLessThanOrEqual(8);
  });

  it("maps a pixel back to the nearest time", () => {
    const model = buildChartModel(series([point(0), point(12)]), "VPD", range, width, height)!;
    const time = model.timeAt(model.points[1].x);
    expect(nearestIndex(model.points, time)).toBe(1);
  });
});
