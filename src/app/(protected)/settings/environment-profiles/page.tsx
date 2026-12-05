"use client";

import { useEffect, useState } from "react";
import { apiJson, SessionExpiredError } from "@/lib/api/clientFetch";
import type { EnvironmentProfile } from "@/lib/api/environmentProfileClient";
import { errorMessage } from "@/lib/api/errorMessage";
import { useHabitat } from "@/lib/context/HabitatContext";
import DeleteProfileDialog from "./_components/DeleteProfileDialog";
import ProfileCard from "./_components/ProfileCard";
import ProfileFormModal from "./_components/ProfileFormModal";
import { primaryButtonClass, secondaryButtonClass } from "./_components/styles";

type LoadResult =
  | { key: number; profiles: EnvironmentProfile[] }
  | { key: number; error: string };

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; profile: EnvironmentProfile }
  | { kind: "delete"; profile: EnvironmentProfile }
  | null;

const panelClass = "bg-white rounded-2xl shadow-sm border border-gray-100 p-6 text-center";
const gridClass = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4";

/** Settings › Environment profiles: the user's profiles (not habitat-scoped). */
export default function EnvironmentProfilesPage() {
  const { refetch: refetchHabitats } = useHabitat();
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [habitatRefreshFailed, setHabitatRefreshFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiJson<EnvironmentProfile[]>("/api/environment-profiles", { signal: controller.signal })
      .then((profiles) => setResult({ key: reloadKey, profiles }))
      .catch((err: unknown) => {
        if (controller.signal.aborted || err instanceof SessionExpiredError) return;
        setResult({ key: reloadKey, error: errorMessage(err, "Could not load your profiles.") });
      });
    return () => controller.abort();
  }, [reloadKey]);

  // Loading = no result for the latest request yet (keep the list on reload).
  const current = result?.key === reloadKey ? result : null;
  const profiles = result && "profiles" in result ? result.profiles : null;
  const error = current && "error" in current ? current.error : null;
  const isInitialLoad = !current && !profiles;

  const reload = () => setReloadKey((n) => n + 1);

  // A habitat using a changed profile has new effective ranges. A failed
  // background refresh keeps the old list, so tell the user and offer a retry.
  function refreshHabitats() {
    setHabitatRefreshFailed(false);
    refetchHabitats().catch(() => setHabitatRefreshFailed(true));
  }

  function handleSaved() {
    setDialog(null);
    reload();
    refreshHabitats();
  }

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-gaia-greenDeep tracking-tight">
            Environment Profiles
          </h2>
          <p className="text-xs text-gaia-darkText/60">
            Target ranges for VPD, temperature and humidity that your habitats can use.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialog({ kind: "create" })}
          className={`self-start sm:self-auto ${primaryButtonClass}`}
        >
          + New Profile
        </button>
      </div>

      {habitatRefreshFailed && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl border border-gaia-alert-critical/30 bg-white p-4"
        >
          <p className="text-sm text-gaia-alert-critical">
            Your change was saved, but your habitats&apos; ranges could not be refreshed. The dashboard may show the old ranges.
          </p>
          <button type="button" onClick={refreshHabitats} className={`self-start sm:self-auto ${secondaryButtonClass}`}>
            Retry
          </button>
        </div>
      )}

      {isInitialLoad && (
        <div className={gridClass} role="status">
          <span className="sr-only">Loading profiles…</span>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl border border-gray-100 bg-white p-4 space-y-3">
              <div className="h-4 w-1/2 rounded bg-gaia-bg" />
              <div className="h-3 w-3/4 rounded bg-gaia-bg" />
              <div className="h-16 rounded bg-gaia-bg" />
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className={panelClass} role="alert">
          <p className="text-sm text-gaia-darkText">{error}</p>
          <button type="button" onClick={reload} className={`mt-3 ${secondaryButtonClass}`}>
            Retry
          </button>
        </div>
      )}

      {!error && profiles && profiles.length === 0 && (
        <div className={panelClass}>
          <p className="font-medium text-gaia-greenDeep">No environment profiles yet</p>
          <p className="mt-1 text-sm text-gaia-darkText/60">
            Your habitats use the default ranges until you create a profile and activate it.
          </p>
          <button
            type="button"
            onClick={() => setDialog({ kind: "create" })}
            className={`mt-4 ${primaryButtonClass}`}
          >
            Create your first profile
          </button>
        </div>
      )}

      {!error && profiles && profiles.length > 0 && (
        <div className={gridClass}>
          {profiles.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              onEdit={() => setDialog({ kind: "edit", profile })}
              onDelete={() => setDialog({ kind: "delete", profile })}
            />
          ))}
        </div>
      )}

      {dialog?.kind === "create" && (
        <ProfileFormModal mode="create" onClose={() => setDialog(null)} onSaved={handleSaved} />
      )}
      {dialog?.kind === "edit" && (
        <ProfileFormModal
          mode="edit"
          profile={dialog.profile}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteProfileDialog
          profile={dialog.profile}
          onClose={() => setDialog(null)}
          onDeleted={handleSaved}
        />
      )}
    </div>
  );
}
