import { NextResponse } from "next/server";
import { environmentProfileClient } from "@/lib/api/environmentProfileClient";
import { withSession } from "@/lib/api/withSession";
import { createProfileSchema } from "@/lib/schemas/environmentProfile";

/** GET /api/environment-profiles: the user's profiles (from the JWT). */
export const GET = withSession("listing environment profiles", async ({ token }) => {
  const profiles = await environmentProfileClient.list(token);
  return NextResponse.json(profiles);
});

/**
 * POST /api/environment-profiles
 * Body is whitelisted by `createProfileSchema` (strict, shape only).
 * Threshold rules and name uniqueness are enforced by NestJS (400 / 409).
 */
export const POST = withSession(
  "creating environment profile",
  async ({ request, token }) => {
    const input = createProfileSchema.parse(await request.json());
    const created = await environmentProfileClient.create(token, input);
    return NextResponse.json(created, { status: 201 });
  },
);
