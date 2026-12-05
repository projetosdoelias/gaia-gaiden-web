import { describe, expect, it } from "vitest";
import {
  createProfileSchema,
  profileFormSchema,
  setActiveProfileSchema,
  toProfileFormErrors,
  updateProfileSchema,
} from "./environmentProfile";

const vpd = { metric: "VPD" as const, lowMin: 0.4, idealMin: 0.8, idealMax: 1.2, highMax: 1.6 };
const humidity = { metric: "HUMIDITY" as const, lowMin: 40, idealMin: 50, idealMax: 65, highMax: 75 };

function formErrors(input: unknown) {
  const result = profileFormSchema.safeParse(input);
  expect(result.success).toBe(false);
  const ranges = (input as { ranges?: { metric: "VPD" }[] }).ranges ?? [];
  return toProfileFormErrors(result.error!, ranges);
}

describe("profileFormSchema (client feedback)", () => {
  it("accepts a valid profile and trims the name", () => {
    const result = profileFormSchema.safeParse({ name: "  Veg  ", ranges: [vpd, humidity] });
    expect(result.success).toBe(true);
    expect(result.data?.name).toBe("Veg");
  });

  it("requires a name and at least one metric", () => {
    const errors = formErrors({ name: " ", ranges: [] });
    expect(errors.name).toBeDefined();
    expect(errors.ranges).toBe("Include at least one metric");
  });

  it("rejects thresholds that are not strictly ascending, per field", () => {
    const errors = formErrors({ name: "A", ranges: [{ ...vpd, idealMin: 0.4 }] });
    expect(errors["VPD.idealMin"]).toBe("Must be greater than the previous value");
    expect(errors["VPD.lowMin"]).toBeUndefined();
  });

  it("rejects humidity outside 0–100", () => {
    const errors = formErrors({ name: "A", ranges: [{ ...humidity, highMax: 101 }] });
    expect(errors["HUMIDITY.highMax"]).toBe("Must be between 0 and 100");
  });

  it("rejects a negative VPD but allows negative temperatures", () => {
    expect(formErrors({ name: "A", ranges: [{ ...vpd, lowMin: -0.1 }] })["VPD.lowMin"]).toBe(
      "Must be at least 0",
    );
    const temp = { metric: "TEMPERATURE", lowMin: -10, idealMin: -2, idealMax: 5, highMax: 8 };
    expect(profileFormSchema.safeParse({ name: "Cold", ranges: [temp] }).success).toBe(true);
  });

  it("rejects an empty number (NaN) and a repeated metric", () => {
    expect(formErrors({ name: "A", ranges: [{ ...vpd, highMax: NaN }] })["VPD.highMax"]).toBe(
      "Enter a number",
    );
    const repeated = profileFormSchema.safeParse({ name: "A", ranges: [vpd, vpd] });
    expect(repeated.success).toBe(false);
  });

  it("limits the name to 60 characters", () => {
    expect(formErrors({ name: "x".repeat(61), ranges: [vpd] }).name).toBeDefined();
  });
});

describe("BFF schemas (shape only)", () => {
  it("leaves threshold rules to the backend", () => {
    const descending = { ...vpd, lowMin: 2, highMax: 0.1 };
    expect(createProfileSchema.safeParse({ name: "A", ranges: [descending] }).success).toBe(true);
  });

  it("rejects unknown keys in the body and in ranges", () => {
    expect(createProfileSchema.safeParse({ name: "A", ranges: [vpd], userId: 1 }).success).toBe(false);
    expect(
      createProfileSchema.safeParse({ name: "A", ranges: [{ ...vpd, source: "profile" }] }).success,
    ).toBe(false);
  });

  it("rejects an unknown metric and more than three ranges", () => {
    expect(createProfileSchema.safeParse({ name: "A", ranges: [{ ...vpd, metric: "CO2" }] }).success).toBe(false);
    expect(createProfileSchema.safeParse({ name: "A", ranges: [vpd, vpd, vpd, vpd] }).success).toBe(false);
  });

  it("update: partial, allows clearing the description, rejects an empty body", () => {
    expect(updateProfileSchema.safeParse({ description: null }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ name: null }).success).toBe(false);
    expect(updateProfileSchema.safeParse({}).success).toBe(false);
  });

  it.each([
    [{ profileId: 3 }, true],
    [{ profileId: null }, true],
    [{ profileId: "3" }, false],
    [{ profileId: 0 }, false],
    [{ profileId: 1.5 }, false],
    [{}, false],
    [{ profileId: 3, habitatId: 1 }, false],
  ])("setActiveProfileSchema %j → %s", (body, ok) => {
    expect(setActiveProfileSchema.safeParse(body).success).toBe(ok);
  });
});
