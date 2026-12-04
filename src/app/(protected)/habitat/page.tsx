"use client";

import { useHabitat } from "@/lib/context/HabitatContext";
import ActiveProfileForm from "./_components/ActiveProfileForm";
import EffectiveRangesTable from "./_components/EffectiveRangesTable";

const panelClass = "bg-white rounded-2xl shadow-sm border border-gray-100 p-6";

/** The selected habitat: details and its active environment profile. */
export default function HabitatPage() {
  const { habitats, selectedHabitatId, isLoading, error, refetch } = useHabitat();
  const habitat = habitats.find((h) => h.id === selectedHabitatId);

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div>
        <h2 className="text-2xl font-bold text-gaia-greenDeep tracking-tight">Habitat</h2>
        <p className="text-xs text-gaia-darkText/60">
          Details and target ranges of the habitat selected in the header.
        </p>
      </div>

      {isLoading && (
        <div className={`${panelClass} space-y-3 animate-pulse`} role="status">
          <span className="sr-only">Loading habitat…</span>
          <div className="h-5 w-1/3 rounded bg-gaia-bg" />
          <div className="h-3 w-2/3 rounded bg-gaia-bg" />
          <div className="h-10 rounded-xl bg-gaia-bg" />
        </div>
      )}

      {!isLoading && error && (
        <div className={`${panelClass} text-center`} role="alert">
          <p className="text-sm text-gaia-darkText">{error}</p>
          <button
            type="button"
            onClick={() => refetch().catch(() => {})}
            className="mt-3 min-h-10 rounded-xl border border-gray-100 bg-white px-4 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !error && !habitat && (
        <div className={`${panelClass} text-center`}>
          <p className="font-medium text-gaia-greenDeep">Select a habitat</p>
          <p className="mt-1 text-sm text-gaia-darkText/60">
            Choose a habitat in the header to see its details.
          </p>
        </div>
      )}

      {!isLoading && !error && habitat && (
        <>
          <section className={`${panelClass} space-y-1`} aria-labelledby="habitat-title">
            <h3 id="habitat-title" className="text-lg font-bold text-gaia-greenDeep break-words">
              {habitat.title}
            </h3>
            {habitat.description ? (
              <p className="text-sm text-gaia-darkText/70 whitespace-pre-line break-words">
                {habitat.description}
              </p>
            ) : (
              <p className="text-sm text-gaia-darkText/40 italic">No description</p>
            )}
          </section>

          <section className={`${panelClass} space-y-4`} aria-labelledby="ranges-title">
            <h3 id="ranges-title" className="text-sm font-bold uppercase tracking-wider text-gaia-greenDeep">
              Target ranges
            </h3>
            {/* Remount per habitat so the selection resets when it changes. */}
            <ActiveProfileForm key={habitat.id} habitat={habitat} onSaved={refetch} />
            <EffectiveRangesTable ranges={habitat.effectiveRanges} />
          </section>
        </>
      )}
    </div>
  );
}
