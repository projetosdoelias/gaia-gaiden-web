import type {
  EffectiveRange,
  EnvironmentProfileSummary,
} from "./environmentProfileClient";
import { httpClient } from "./httpClient";

export type Habitat = {
  id: number;
  title: string;
  description: string | null;
  userId: number;
  activeProfileId: number | null;
  activeProfile: EnvironmentProfileSummary | null;
  /** One entry per metric, already merged by the backend (profile or default). */
  effectiveRanges: EffectiveRange[];
  createdAt: string;
  updatedAt: string;
};

/**
 * Habitat API client.
 *
 * Responsibility:
 * - Knows the NestJS habitat API contract.
 * - Communicates habitat operations to the backend.
 *
 * Uses httpClient underneath — no hidden session or token logic.
 * Authentication header must be provided by the caller (BFF route handler).
 */
export const habitatClient = {
  async list(token: string): Promise<Habitat[]> {
    return (await httpClient("/habitat", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })) as Habitat[];
  },

  /** Sets (or clears, with `null`) the habitat's active profile. */
  async setActiveProfile(
    token: string,
    habitatId: number,
    profileId: number | null,
  ): Promise<Habitat> {
    return (await httpClient(`/habitat/${habitatId}/active-profile`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ profileId }),
    })) as Habitat;
  },
};
