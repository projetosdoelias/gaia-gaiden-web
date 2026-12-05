"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiJson, SessionExpiredError } from "@/lib/api/clientFetch";
import type { TelemetrySeriesResponse } from "@/lib/api/telemetryClient";
import type { Metric } from "@/lib/schemas/environmentProfile";
import { timeZoneSchema, type SeriesRange } from "@/lib/schemas/telemetry";
import { METRIC_INFO, SERIES_METRIC } from "@/lib/telemetry/metrics";

/** Loading (null), loaded or failed state of one metric's series. */
export type SeriesState =
  | { data: TelemetrySeriesResponse }
  | { error: string }
  | null;

/** Result of one request; `key` says which habitat/range/retry it belongs to. */
type Result = { key: string } & NonNullable<SeriesState>;

/** The browser's IANA time zone, or UTC if the runtime reports something unusable. */
function browserTimeZone(): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return timeZoneSchema.safeParse(tz).success ? tz : "UTC";
}

/** User-facing message for a failed request (backend errors carry HTTP status text). */
function errorMessage(err: unknown, metric: Metric): string {
  if (err instanceof ApiError && err.status === 404) return "This habitat was not found.";
  if (err instanceof ApiError && err.status === 403) return err.message;
  return `${METRIC_INFO[metric].label} history could not be loaded.`;
}

/**
 * Fetches one metric's history through the BFF. Each call has its own
 * AbortController and retry counter, so one failing metric never blanks the
 * others.
 */
export function useMetricSeries(
  habitatId: number,
  metric: Metric,
  range: SeriesRange,
  refreshKey: number,
) {
  const [retryCount, setRetryCount] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const key = `${habitatId}|${range}|${retryCount}|${refreshKey}`;
  // Loading = the latest result belongs to an older request.
  const state: SeriesState = result?.key === key ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({
      range,
      metric: SERIES_METRIC[metric],
      tz: browserTimeZone(),
    });
    apiJson<TelemetrySeriesResponse>(
      `/api/habitat/${habitatId}/telemetry/series?${query}`,
      { signal: controller.signal },
    )
      .then((data) => setResult({ key, data }))
      .catch((err: unknown) => {
        // Stale request, or the session ended and /login is loading.
        if (controller.signal.aborted || err instanceof SessionExpiredError) return;
        setResult({ key, error: errorMessage(err, metric) });
      });
    return () => controller.abort();
  }, [habitatId, metric, range, key]);

  const retry = useCallback(() => setRetryCount((n) => n + 1), []);
  return { state, retry };
}
