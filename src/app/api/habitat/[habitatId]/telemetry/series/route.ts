import { NextResponse } from "next/server";
import { telemetryClient } from "@/lib/api/telemetryClient";
import { withSession } from "@/lib/api/withSession";
import { idParamSchema } from "@/lib/schemas/plant";
import { rangeToBucket, rangeToWindow, seriesQuerySchema } from "@/lib/schemas/telemetry";

type Ctx = RouteContext<"/api/habitat/[habitatId]/telemetry/series">;

/**
 * GET /api/habitat/:habitatId/telemetry/series?range=24h|7d|30d&metric=vpd|temperature|humidity&tz=<IANA>
 *
 * Forwards to NestJS GET /habitat/:habitatId/telemetry/series. The preset is
 * turned into `from`/`to` and a bucket (`hour` for 24h/7d; unset for 30d, so
 * the backend picks `day`).
 * Zod errors → 400 "Validation failed"; backend errors keep their status
 * (both mapped by `withSession`).
 */
export const GET = withSession<Ctx>(
  "fetching telemetry series",
  async ({ request, ctx, token }) => {
    const habitatId = idParamSchema.safeParse((await ctx.params).habitatId);
    if (!habitatId.success) {
      return NextResponse.json(
        { message: "Invalid habitat ID" },
        { status: 400 },
      );
    }

    const { range, metric, tz } = seriesQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );

    const bucket = rangeToBucket(range);
    const series = await telemetryClient.getSeries(token, habitatId.data, {
      ...rangeToWindow(range),
      ...(bucket && { bucket }),
      metric,
      tz,
    });
    return NextResponse.json(series);
  },
);
