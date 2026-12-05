"use client";

import { useEffect, useState, useCallback } from "react";
import { useHabitat } from "@/lib/context/HabitatContext";
import { apiJson, SessionExpiredError } from "@/lib/api/clientFetch";
import { findRange } from "@/lib/telemetry/bands";
import { ClimateHistory } from "./_components/ClimateHistory";
import { ReadingCard } from "./_components/ReadingCard";

type TelemetryEntry = {
  id: number;
  habitatId: number;
  recordedAt: string;
  createdAt: string;
  temperature: number;
  humidity: number;
  vpd: number;
};

type TelemetryResponse = {
  message?: string;
  data: TelemetryEntry | null;
};

/** Outcome of one latest-reading request (`key` = habitat + refresh count). */
type LastTelemetryResult = {
  key: string;
  habitatId: number;
  telemetry: TelemetryEntry | null;
  fetchedAt: Date | null;
  error: string | null;
};

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DashboardPage() {
  const { selectedHabitatId, habitats, isLoading: habitatsLoading } =
    useHabitat();

  const [refreshCount, setRefreshCount] = useState(0);
  const [result, setResult] = useState<LastTelemetryResult | null>(null);

  const selectedHabitat = habitats.find((h) => h.id === selectedHabitatId);
  const ranges = selectedHabitat?.effectiveRanges;

  // Loading is derived: the stored result belongs to an older request.
  const requestKey = `${selectedHabitatId}|${refreshCount}`;
  const isLoading = selectedHabitatId !== null && result?.key !== requestKey;
  // Keep showing the habitat's previous reading while a refresh is in flight.
  const shown = result?.habitatId === selectedHabitatId ? result : null;
  const telemetry = shown?.telemetry ?? null;
  const lastFetched = shown?.fetchedAt ?? null;
  const error = isLoading ? null : (shown?.error ?? null);

  const fetchLastTelemetry = useCallback(() => setRefreshCount((n) => n + 1), []);

  useEffect(() => {
    if (selectedHabitatId === null) return;
    const controller = new AbortController();
    const done = (patch: Omit<LastTelemetryResult, "key" | "habitatId">) =>
      setResult({ key: requestKey, habitatId: selectedHabitatId, ...patch });

    apiJson<TelemetryResponse>(`/api/telemetry/${selectedHabitatId}/last`, {
      signal: controller.signal,
    })
      .then((res) => done({ telemetry: res.data ?? null, fetchedAt: new Date(), error: null }))
      .catch((err: unknown) => {
        // Stale request, or the session ended and /login is loading: no error flash.
        if (controller.signal.aborted || err instanceof SessionExpiredError) return;
        const message = err instanceof Error ? err.message : "Failed to load telemetry data";
        done({ telemetry: null, fetchedAt: null, error: message });
      });
    return () => controller.abort();
  }, [selectedHabitatId, requestKey]);

  const habitatName = selectedHabitat?.title ?? "Climate Zone";
  const lastUpdated = lastFetched ? formatTimestamp(lastFetched.toISOString()) : "—";

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-gaia-greenDeep tracking-tight">
            Environmental Telemetry
          </h2>
          <p className="text-xs text-gaia-darkText/60">
            Live metrics from{" "}
            <span className="font-semibold text-gaia-greenDeep">
              {habitatName}
            </span>
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={fetchLastTelemetry}
            disabled={isLoading || selectedHabitatId === null}
            className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-xl shadow-xs border border-gray-100 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Refresh telemetry data"
          >
            <svg className={`h-4 w-4 text-gaia-greenDeep ${isLoading ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="text-xs font-semibold text-gaia-darkText">
              {isLoading ? "Loading..." : "Refresh"}
            </span>
          </button>

          <div className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-xl shadow-xs border border-gray-100">
            <span className={`h-2 w-2 rounded-full animate-pulse ${telemetry ? "bg-gaia-alert-success" : "bg-gray-300"}`} />
            <span className="text-xs font-semibold text-gaia-greenDeep">
              {telemetry ? "Sensors Syncing" : "Awaiting Data"}
            </span>
          </div>
        </div>
      </div>

      {/* No habitat selected */}
      {selectedHabitatId === null && !habitatsLoading && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
          <p className="text-amber-800 font-medium">Please select a habitat from the header dropdown to view telemetry data.</p>
        </div>
      )}

      {/* Habitats loading */}
      {habitatsLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center space-x-3">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-gaia-greenDeep border-t-transparent" />
            <span className="text-sm text-gray-500">Loading habitats...</span>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && !isLoading && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
          <p className="text-red-700 text-sm">{error}</p>
          <button onClick={fetchLastTelemetry} className="mt-2 text-xs text-red-600 underline hover:no-underline">Try again</button>
        </div>
      )}

      {/* Telemetry loading */}
      {isLoading && selectedHabitatId !== null && (
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center space-x-3">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-gaia-greenDeep border-t-transparent" />
            <span className="text-sm text-gray-500">Loading telemetry...</span>
          </div>
        </div>
      )}

      {/* No telemetry data */}
      {!isLoading && !error && !telemetry && selectedHabitatId !== null && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 text-center">
          <p className="text-blue-800 font-medium">No telemetry data yet for this habitat.</p>
          <p className="text-blue-600 text-sm mt-1">Submit telemetry data or wait for sensors to report.</p>
        </div>
      )}

      {/* LATEST READINGS */}
      {telemetry && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ReadingCard metric="TEMPERATURE" title="Ambient Temperature" icon="🌡️" value={telemetry.temperature} range={findRange(ranges, "TEMPERATURE")} lastUpdated={lastUpdated} />
          <ReadingCard metric="HUMIDITY" title="Relative Humidity" icon="💧" value={telemetry.humidity} range={findRange(ranges, "HUMIDITY")} lastUpdated={lastUpdated} />
          <ReadingCard metric="VPD" title="Vapor Pressure Deficit" icon="🌿" value={telemetry.vpd} range={findRange(ranges, "VPD")} lastUpdated={lastUpdated} showDefaultHint />
        </div>
      )}

      {/* CLIMATE HISTORY */}
      {selectedHabitatId !== null && !habitatsLoading && (
        <ClimateHistory habitatId={selectedHabitatId} ranges={ranges} refreshKey={refreshCount} />
      )}
    </div>
  );
}
