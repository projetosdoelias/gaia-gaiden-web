"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { apiJson, SessionExpiredError } from "@/lib/api/clientFetch";
import type { EnvironmentProfile } from "@/lib/api/environmentProfileClient";
import { errorMessage } from "@/lib/api/errorMessage";
import type { Habitat } from "@/lib/api/habitatClient";

type Props = {
  habitat: Habitat;
  /** Called after a successful save (refreshes `HabitatContext`). */
  onSaved: () => Promise<void>;
};

type ProfilesState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; profiles: EnvironmentProfile[] };

const NONE = "";

const selectClass =
  "w-full min-h-10 px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gaia-greenMint focus:border-transparent disabled:opacity-50";
const primaryButtonClass =
  "inline-flex items-center justify-center min-h-10 text-sm bg-gaia-greenDeep text-white px-4 py-2 rounded-xl shadow-sm hover:bg-gaia-greenDeep/90 transition-all focus:outline-none focus:ring-2 focus:ring-gaia-greenMint disabled:opacity-50 disabled:cursor-not-allowed";

/** Selects the habitat's active environment profile (or none = defaults). */
export default function ActiveProfileForm({ habitat, onSaved }: Props) {
  const selectId = useId();
  const [retry, setRetry] = useState(0);
  const [profiles, setProfiles] = useState<ProfilesState>({ status: "loading" });
  const [selected, setSelected] = useState<string>(
    habitat.activeProfileId === null ? NONE : String(habitat.activeProfileId),
  );
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string }
  >({ kind: "idle" });
  const savingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    apiJson<EnvironmentProfile[]>("/api/environment-profiles", { signal: controller.signal })
      .then((data) => setProfiles({ status: "ready", profiles: data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted || err instanceof SessionExpiredError) return;
        setProfiles({ status: "error", message: errorMessage(err, "Could not load your profiles.") });
      });
    return () => controller.abort();
  }, [retry]);

  const current = habitat.activeProfileId === null ? NONE : String(habitat.activeProfileId);
  const isSaving = status.kind === "saving";
  const isDirty = selected !== current;
  // The active profile may be missing from the list (e.g. deleted). Keep it
  // as an option so the select matches the habitat and "None" can be saved.
  const activeMissing =
    profiles.status === "ready" &&
    current !== NONE &&
    !profiles.profiles.some((p) => String(p.id) === current);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingRef.current || !isDirty) return;
    savingRef.current = true;
    setStatus({ kind: "saving" });
    try {
      await apiJson(`/api/habitat/${habitat.id}/active-profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: selected === NONE ? null : Number(selected) }),
      });
    } catch (err) {
      if (err instanceof SessionExpiredError) return;
      setStatus({ kind: "error", message: errorMessage(err, "Could not save the active profile.") });
      savingRef.current = false;
      return;
    }
    try {
      await onSaved();
      setStatus({ kind: "saved" });
    } catch {
      // The PATCH worked; only the refresh of the habitat list failed.
      setStatus({
        kind: "error",
        message: "Saved, but the new ranges could not be loaded. Reload the page to see them.",
      });
    } finally {
      savingRef.current = false;
    }
  }

  if (profiles.status === "loading") {
    return (
      <div className="space-y-2 animate-pulse" role="status">
        <span className="sr-only">Loading profiles…</span>
        <div className="h-3 w-24 rounded bg-gaia-bg" />
        <div className="h-10 rounded-xl bg-gaia-bg" />
      </div>
    );
  }

  if (profiles.status === "error") {
    return (
      <div role="alert" className="space-y-2">
        <p className="text-sm text-gaia-darkText">{profiles.message}</p>
        <button
          type="button"
          onClick={() => {
            setProfiles({ status: "loading" });
            setRetry((n) => n + 1);
          }}
          className="min-h-10 rounded-xl border border-gray-100 bg-white px-4 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor={selectId} className="block text-xs font-medium text-gaia-darkText/70 mb-1">
          Active environment profile
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            id={selectId}
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              setStatus({ kind: "idle" });
            }}
            disabled={isSaving}
            className={selectClass}
          >
            <option value={NONE}>None (use defaults)</option>
            {activeMissing && (
              <option value={current}>
                {habitat.activeProfile?.name ?? "Unknown profile"} (unavailable)
              </option>
            )}
            {profiles.profiles.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name}
              </option>
            ))}
          </select>
          <button type="submit" disabled={!isDirty || isSaving} className={primaryButtonClass}>
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      <p className="text-xs text-gaia-darkText/60" aria-live="polite">
        {status.kind === "saved" && (
          <span className="text-gaia-alert-success font-medium">Saved. The dashboard now uses these ranges.</span>
        )}
      </p>
      {status.kind === "error" && (
        <p role="alert" className="text-xs text-gaia-alert-critical">
          {status.message}
        </p>
      )}

      <p className="text-xs text-gaia-darkText/60">
        {profiles.profiles.length === 0 ? "You have no profiles yet. " : ""}
        <Link
          href="/settings/environment-profiles"
          className="font-medium text-gaia-greenDeep underline underline-offset-2 hover:no-underline"
        >
          Manage environment profiles
        </Link>
      </p>
    </form>
  );
}
