import { describe, expect, it } from "vitest";
import { humidityTop, temperatureDomain, vpdTop, yDomain } from "./metricChartDomain";

const pt = (min: number, max = min) => ({ min, max });

describe("VPD domain", () => {
  const range = { lowMin: 0.4, idealMin: 0.8, idealMax: 1.2, highMax: 1.6 };

  it("starts at zero", () => {
    expect(yDomain("VPD", [pt(0.9, 1.1)], range)[0]).toBe(0);
  });

  it("leaves room above highMax so the Critical band shows", () => {
    expect(vpdTop([pt(0.5)], range)).toBe(2);
    expect(vpdTop([pt(0)], range)).toBe(2);
    expect(vpdTop([pt(0.5)], { ...range, highMax: 2.2 })).toBe(3);
  });

  it("rounds the highest max up to 0.5 kPa", () => {
    expect(vpdTop([pt(1.5, 2.1)], range)).toBe(2.5);
  });

  it("follows the data alone without a range", () => {
    expect(vpdTop([pt(1.1)], null)).toBe(1.5);
    expect(vpdTop([pt(0)], null)).toBe(0.5);
  });
});

describe("humidity domain", () => {
  const range = { lowMin: 40, idealMin: 50, idealMax: 70, highMax: 80 };

  it("starts at zero and ends at a nice value above highMax", () => {
    expect(yDomain("HUMIDITY", [pt(55, 65)], range)).toEqual([0, 90]);
  });

  it("follows data above highMax", () => {
    expect(humidityTop([pt(60, 87)], range)).toBe(100);
    expect(humidityTop([pt(60, 83)], { ...range, highMax: 60 })).toBe(90);
  });

  it("never goes above 100%", () => {
    expect(humidityTop([pt(90, 100)], range)).toBe(100);
    expect(humidityTop([pt(50)], { ...range, highMax: 98 })).toBe(100);
  });

  it("still has a scale for a flat-zero series without a range", () => {
    expect(humidityTop([pt(0)], null)).toBe(10);
  });
});

describe("temperature domain", () => {
  const range = { lowMin: 15, idealMin: 20, idealMax: 26, highMax: 30 };

  it("is not zero-based and covers the bands", () => {
    // [15, 30] padded by 1.5 → [13.5, 31.5] → nice → [12, 32]
    expect(yDomain("TEMPERATURE", [pt(23, 25)], range)).toEqual([12, 32]);
  });

  it("extends to data outside the range", () => {
    const [bottom, top] = temperatureDomain([pt(10, 34)], range);
    expect(bottom).toBeLessThanOrEqual(10);
    expect(top).toBeGreaterThanOrEqual(34);
    expect(bottom).toBeGreaterThan(0);
  });

  it("pads a flat series without a range", () => {
    const [bottom, top] = temperatureDomain([pt(22)], null);
    expect(bottom).toBeLessThan(22);
    expect(top).toBeGreaterThan(22);
    expect(top - bottom).toBeLessThanOrEqual(4);
  });

  it("handles negative temperatures", () => {
    const [bottom, top] = temperatureDomain([pt(-6, -2)], null);
    expect(bottom).toBeLessThanOrEqual(-7);
    expect(top).toBeGreaterThanOrEqual(-1);
  });
});
