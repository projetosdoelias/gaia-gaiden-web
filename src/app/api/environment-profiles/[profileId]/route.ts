import { NextResponse } from "next/server";
import { environmentProfileClient } from "@/lib/api/environmentProfileClient";
import { withSession } from "@/lib/api/withSession";
import { updateProfileSchema } from "@/lib/schemas/environmentProfile";
import { idParamSchema } from "@/lib/schemas/plant";

type Ctx = RouteContext<"/api/environment-profiles/[profileId]">;

async function parseProfileId(ctx: Ctx): Promise<number | null> {
  const parsed = idParamSchema.safeParse((await ctx.params).profileId);
  return parsed.success ? parsed.data : null;
}

function invalidProfileId() {
  return NextResponse.json({ message: "Invalid profile ID" }, { status: 400 });
}

/** GET /api/environment-profiles/:profileId */
export const GET = withSession<Ctx>(
  "fetching environment profile",
  async ({ ctx, token }) => {
    const id = await parseProfileId(ctx);
    if (id === null) return invalidProfileId();

    const profile = await environmentProfileClient.retrieve(token, id);
    return NextResponse.json(profile);
  },
);

/**
 * PATCH /api/environment-profiles/:profileId
 * Partial update; `ranges`, when sent, replaces all ranges in NestJS.
 */
export const PATCH = withSession<Ctx>(
  "updating environment profile",
  async ({ request, ctx, token }) => {
    const id = await parseProfileId(ctx);
    if (id === null) return invalidProfileId();

    const input = updateProfileSchema.parse(await request.json());
    const updated = await environmentProfileClient.update(token, id, input);
    return NextResponse.json(updated);
  },
);

/**
 * DELETE /api/environment-profiles/:profileId
 * Soft delete in NestJS (habitats using it fall back to defaults). Returns 204.
 */
export const DELETE = withSession<Ctx>(
  "deleting environment profile",
  async ({ ctx, token }) => {
    const id = await parseProfileId(ctx);
    if (id === null) return invalidProfileId();

    await environmentProfileClient.delete(token, id);
    return new NextResponse(null, { status: 204 });
  },
);
