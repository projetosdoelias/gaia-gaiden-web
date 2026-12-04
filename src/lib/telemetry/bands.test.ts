import { describe, expect, it } from "vitest";
import { findRange, getBand, toBands } from "./bands";

const vpd = { lowMin: 0.4, idealMin: 0.8, idealMax: 1.2, highMax: 1.6 };

describe("getBand", () => {
  it.each([
    [0, "Too Low"],
    [0.39, "Too Low"],
    [0.4, "Low"],
    [0.79, "Low"],
    [0.8, "Ideal"],
    [1.2, "Ideal"],
    [1.21, "High"],
    [1.6, "High"],
    [1.61, "Critical"],
    [3, "Critical"],
  ])("%d is %s for a 0.4/0.8/1.2/1.6 range", (value, label) => {
    expect(getBand(value, vpd).label).toBe(label);
  });

  it("follows a custom range", () => {
    const custom = { lowMin: 0.5, idealMin: 0.9, idealMax: 1.3, highMax: 1.7 };
    expect(getBand(0.85, custom).label).toBe("Low");
    expect(getBand(1.3, custom).label).toBe("Ideal");
    expect(getBand(1.65, custom).label).toBe("High");
  });

  it("handles negative values (temperature)", () => {
    const temp = { lowMin: -5, idealMin: 0, idealMax: 10, highMax: 15 };
    expect(getBand(-20, temp).label).toBe("Too Low");
    expect(getBand(-1, temp).label).toBe("Low");
    expect(getBand(0, temp).label).toBe("Ideal");
  });

  it("gives each band its tone", () => {
    expect(getBand(1, vpd).tone).toBe("ideal");
    expect(getBand(0.5, vpd).tone).toBe("warning");
    expect(getBand(2, vpd).tone).toBe("critical");
  });
});

describe("toBands", () => {
  it("covers the whole number line with contiguous bands", () => {
    const bands = toBands(vpd);
    expect(bands.map((b) => b.label)).toEqual(["Too Low", "Low", "Ideal", "High", "Critical"]);
    expect(bands[0].min).toBe(-Infinity);
    expect(bands[4].max).toBe(Infinity);
    for (let i = 1; i < bands.length; i++) expect(bands[i].min).toBe(bands[i - 1].max);
  });
});

describe("findRange", () => {
  const ranges = [{ metric: "HUMIDITY" as const, ...vpd }];

  it("finds a metric's range or returns null", () => {
    expect(findRange(ranges, "HUMIDITY")).toBe(ranges[0]);
    expect(findRange(ranges, "VPD")).toBeNull();
    expect(findRange(undefined, "VPD")).toBeNull();
  });
});
