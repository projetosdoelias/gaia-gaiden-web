import { NextResponse } from "next/server";
import { environmentProfileClient } from "@/lib/api/environmentProfileClient";
import { withSession } from "@/lib/api/withSession";

/** GET /api/environment-profiles/defaults: the system default ranges. */
export const GET = withSession(
  "fetching default ranges",
  async ({ token }) => {
    const defaults = await environmentProfileClient.defaults(token);
    return NextResponse.json(defaults);
  },
);
