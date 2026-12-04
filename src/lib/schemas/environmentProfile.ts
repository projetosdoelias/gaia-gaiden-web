import { z } from "zod";

/** Metrics a profile can target (NestJS `Metric` enum), in display order. */
export const METRICS = ["VPD", "TEMPERATURE", "HUMIDITY"] as const;
export type Metric = (typeof METRICS)[number];

export const THRESHOLD_KEYS = ["lowMin", "idealMin", "idealMax", "highMax"] as const;
export type ThresholdKey = (typeof THRESHOLD_KEYS)[number];

export const PROFILE_NAME_MAX = 60;
export const PROFILE_DESCRIPTION_MAX = 500;

/* ------------------------------------------------------------------ */
/* Shape-only schemas (used by the BFF). No domain rules here: the     */
/* backend decides ordering, bounds and name uniqueness.               */
/* ------------------------------------------------------------------ */

/** Zod 4 numbers already reject NaN and ±Infinity. */
const threshold = z.number({ error: "Enter a number" });

export const metricRangeSchema = z
  .object({
    metric: z.enum(METRICS),
    lowMin: threshold,
    idealMin: threshold,
    idealMax: threshold,
    highMax: threshold,
  })
  .strict();

const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(PROFILE_NAME_MAX, `Name must be at most ${PROFILE_NAME_MAX} characters`);

const descriptionSchema = z
  .string()
  .trim()
  .max(
    PROFILE_DESCRIPTION_MAX,
    `Description must be at most ${PROFILE_DESCRIPTION_MAX} characters`,
  );

const rangesSchema = z
  .array(metricRangeSchema)
  .min(1, "Include at least one metric")
  .max(METRICS.length);

export const createProfileSchema = z
  .object({
    name: nameSchema,
    description: descriptionSchema.optional(),
    ranges: rangesSchema,
  })
  .strict();

/** PATCH: all optional; `description: null` clears it; `ranges` replaces all. */
export const updateProfileSchema = z
  .object({
    name: nameSchema.optional(),
    description: descriptionSchema.nullable().optional(),
    ranges: rangesSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

export const setActiveProfileSchema = z
  .object({ profileId: z.number().int().positive().nullable() })
  .strict();

export type MetricRangeInput = z.infer<typeof metricRangeSchema>;
export type CreateProfileInput = z.infer<typeof createProfileSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type SetActiveProfileInput = z.infer<typeof setActiveProfileSchema>;

/* ------------------------------------------------------------------ */
/* Form schema (client only): fast feedback that mirrors the backend   */
/* rules. The backend stays the source of truth.                       */
/* ------------------------------------------------------------------ */

/** Allowed value bounds per metric (inclusive). Missing side = unbounded. */
const METRIC_BOUNDS: Record<Metric, { min?: number; max?: number }> = {
  VPD: { min: 0 },
  TEMPERATURE: {},
  HUMIDITY: { min: 0, max: 100 },
};

export const profileFormSchema = createProfileSchema.superRefine((value, ctx) => {
  const seen = new Set<Metric>();
  value.ranges.forEach((range, index) => {
    if (seen.has(range.metric)) {
      ctx.addIssue({
        code: "custom",
        path: ["ranges", index, "metric"],
        message: "Each metric can only appear once",
      });
    }
    seen.add(range.metric);

    const { min, max } = METRIC_BOUNDS[range.metric];
    for (const key of THRESHOLD_KEYS) {
      const v = range[key];
      if ((min !== undefined && v < min) || (max !== undefined && v > max)) {
        const bounds =
          min !== undefined && max !== undefined
            ? `between ${min} and ${max}`
            : `at least ${min}`;
        ctx.addIssue({
          code: "custom",
          path: ["ranges", index, key],
          message: `Must be ${bounds}`,
        });
      }
    }

    for (let i = 1; i < THRESHOLD_KEYS.length; i++) {
      const prev = THRESHOLD_KEYS[i - 1];
      const key = THRESHOLD_KEYS[i];
      if (!(range[key] > range[prev])) {
        ctx.addIssue({
          code: "custom",
          path: ["ranges", index, key],
          message: "Must be greater than the previous value",
        });
      }
    }
  });
});

/**
 * Form errors: `name`, `description`, `ranges` (array-level), and
 * per-metric threshold errors keyed as `${metric}.${key}`.
 */
export type ProfileFormErrors = Partial<Record<string, string>>;

/** Map a Zod error to the first message per form field. */
export function toProfileFormErrors(
  error: z.ZodError,
  ranges: readonly { metric: Metric }[],
): ProfileFormErrors {
  const result: ProfileFormErrors = {};
  for (const issue of error.issues) {
    const [root, index, key] = issue.path;
    let field: string;
    if (root === "ranges" && typeof index === "number" && typeof key === "string") {
      field = `${ranges[index]?.metric ?? index}.${key}`;
    } else {
      field = String(root ?? "form");
    }
    result[field] ??= issue.message;
  }
  return result;
}
