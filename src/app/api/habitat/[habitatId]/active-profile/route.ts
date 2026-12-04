import { NextResponse } from "next/server";
import { habitatClient } from "@/lib/api/habitatClient";
import { withSession } from "@/lib/api/withSession";
import { setActiveProfileSchema } from "@/lib/schemas/environmentProfile";
import { idParamSchema } from "@/lib/schemas/plant";

type Ctx = RouteContext<"/api/habitat/[habitatId]/active-profile">;

/**
 * PATCH /api/habitat/:habitatId/active-profile
 * Body `{ profileId: number | null }` (strict). The habitat comes from the
 * route param; ownership of habitat and profile is checked by NestJS (404).
 * Returns the updated habitat, including `effectiveRanges`.
 */
export const PATCH = withSession<Ctx>(
  "setting active profile",
  async ({ request, ctx, token }) => {
    const habitatId = idParamSchema.safeParse((await ctx.params).habitatId);
    if (!habitatId.success) {
      return NextResponse.json({ message: "Invalid habitat ID" }, { status: 400 });
    }

    const { profileId } = setActiveProfileSchema.parse(await request.json());
    const habitat = await habitatClient.setActiveProfile(
      token,
      habitatId.data,
      profileId,
    );
    return NextResponse.json(habitat);
  },
);
