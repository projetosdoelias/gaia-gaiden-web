import type { Metric } from "@/lib/schemas/environmentProfile";
import { httpClient } from "./httpClient";

export type { Metric };

/**
 * Target thresholds for one metric (VPD in kPa, TEMPERATURE in °C,
 * HUMIDITY in % RH). The backend enforces lowMin < idealMin < idealMax < highMax.
 */
export type MetricRange = {
  metric: Metric;
  lowMin: number;
  idealMin: number;
  idealMax: number;
  highMax: number;
};

/** A habitat's resolved range for a metric, and where it came from. */
export type EffectiveRange = MetricRange & { source: "profile" | "default" };

/** Profile as embedded in a habitat response (`activeProfile`). */
export type EnvironmentProfileSummary = {
  id: number;
  name: string;
  description: string | null;
  ranges: MetricRange[];
};

/** Profile as returned by /environment-profiles (dates are ISO strings). */
export type EnvironmentProfile = EnvironmentProfileSummary & {
  userId: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** Body accepted by POST /environment-profiles (1 to 3 ranges, one per metric). */
export type CreateEnvironmentProfileDto = {
  name: string;
  description?: string;
  ranges: MetricRange[];
};

/** Body accepted by PATCH /environment-profiles/:id. `ranges` replaces all ranges. */
export type UpdateEnvironmentProfileDto = {
  name?: string;
  description?: string | null;
  ranges?: MetricRange[];
};

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/**
 * Environment profiles API client.
 *
 * Knows the NestJS contract under /environment-profiles.
 * No session logic: the caller (BFF route handler) passes the token.
 */
export const environmentProfileClient = {
  async list(token: string): Promise<EnvironmentProfile[]> {
    return httpClient("/environment-profiles", {
      method: "GET",
      headers: auth(token),
    }) as Promise<EnvironmentProfile[]>;
  },

  async defaults(token: string): Promise<MetricRange[]> {
    return httpClient("/environment-profiles/defaults", {
      method: "GET",
      headers: auth(token),
    }) as Promise<MetricRange[]>;
  },

  async retrieve(token: string, id: number): Promise<EnvironmentProfile> {
    return httpClient(`/environment-profiles/${id}`, {
      method: "GET",
      headers: auth(token),
    }) as Promise<EnvironmentProfile>;
  },

  async create(
    token: string,
    dto: CreateEnvironmentProfileDto,
  ): Promise<EnvironmentProfile> {
    return httpClient("/environment-profiles", {
      method: "POST",
      headers: auth(token),
      body: JSON.stringify(dto),
    }) as Promise<EnvironmentProfile>;
  },

  async update(
    token: string,
    id: number,
    dto: UpdateEnvironmentProfileDto,
  ): Promise<EnvironmentProfile> {
    return httpClient(`/environment-profiles/${id}`, {
      method: "PATCH",
      headers: auth(token),
      body: JSON.stringify(dto),
    }) as Promise<EnvironmentProfile>;
  },

  async delete(token: string, id: number): Promise<void> {
    // Backend returns { deleted: true } (soft delete); the BFF answers 204.
    await httpClient(`/environment-profiles/${id}`, {
      method: "DELETE",
      headers: auth(token),
    });
  },
};
