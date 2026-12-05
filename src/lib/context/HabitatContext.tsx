"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { apiJson, SessionExpiredError } from "@/lib/api/clientFetch";
import type { Habitat } from "@/lib/api/habitatClient";

export type { Habitat };

type HabitatContextValue = {
  /** List of habitats for the logged-in user */
  habitats: Habitat[];
  /** Currently selected habitat ID (null when none selected) */
  selectedHabitatId: number | null;
  /** Select a habitat by ID */
  setSelectedHabitatId: (id: number) => void;
  /** Whether habitats are being loaded */
  isLoading: boolean;
  /** Error message if fetching failed */
  error: string | null;
  /**
   * Refetch habitats from the API. Once a list is loaded this is a background
   * refresh: `isLoading` stays false, the current list stays visible, and a
   * failure rejects the promise instead of setting `error`.
   */
  refetch: () => Promise<void>;
};

/** Only a non-sensitive habitat id is stored here (never tokens). */
const SELECTED_HABITAT_STORAGE_KEY = "gaia:selectedHabitatId";

function readStoredHabitatId(): number | null {
  try {
    const raw = window.localStorage.getItem(SELECTED_HABITAT_STORAGE_KEY);
    return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
  } catch {
    // Storage unavailable (private mode, blocked): no restore.
    return null;
  }
}

function requestHabitats(): Promise<Habitat[]> {
  return apiJson<Habitat[]>("/api/habitat");
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Failed to load habitats";
}

const HabitatContext = createContext<HabitatContextValue | undefined>(
  undefined,
);

export function HabitatProvider({ children }: { children: ReactNode }) {
  const [habitats, setHabitats] = useState<Habitat[]>([]);
  const [selectedHabitatId, setSelectedHabitatId] = useState<number | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stores the list and, if nothing is selected yet, restores the persisted
  // habitat when it still belongs to the user (otherwise the first one).
  // Storage is only read here, after the request resolves (never during
  // render), so this stays hydration-safe.
  const applyHabitats = useCallback((data: Habitat[]) => {
    setHabitats(data);
    if (data.length > 0) {
      const restored = data.find((h) => h.id === readStoredHabitatId());
      const fallbackId = restored ? restored.id : data[0].id;
      setSelectedHabitatId((prev) => prev ?? fallbackId);
    }
  }, []);

  const hasHabitats = habitats.length > 0;
  // Only the latest refetch may apply its result (saves can overlap).
  const requestIdRef = useRef(0);

  const fetchHabitats = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isLatest = () => requestId === requestIdRef.current;

    // Background refresh when a list is already shown, so pages (and the
    // dashboard chart) don't unmount while e.g. a new active profile loads.
    const background = hasHabitats;
    if (!background) {
      setIsLoading(true);
      setError(null);
    }
    try {
      const data = await requestHabitats();
      if (isLatest()) applyHabitats(data);
    } catch (err) {
      // Session end is already redirecting to /login: no error flash.
      if (err instanceof SessionExpiredError || !isLatest()) return;
      // Keep the current list on a failed background refresh; the caller
      // decides how to tell the user.
      if (background) throw err;
      setError(toErrorMessage(err));
    } finally {
      if (isLatest()) setIsLoading(false);
    }
  }, [applyHabitats, hasHabitats]);

  // Auto-fetch habitats on mount (initial state is already loading/no error).
  // It takes a request id too, so a refetch started meanwhile wins.
  useEffect(() => {
    let cancelled = false;
    const requestId = ++requestIdRef.current;
    const isCurrent = () => !cancelled && requestId === requestIdRef.current;
    requestHabitats()
      .then((data) => {
        if (isCurrent()) applyHabitats(data);
      })
      .catch((err: unknown) => {
        if (!isCurrent() || err instanceof SessionExpiredError) return;
        setError(toErrorMessage(err));
      })
      .finally(() => {
        if (isCurrent()) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyHabitats]);

  // Persist the selection whenever it changes.
  useEffect(() => {
    if (selectedHabitatId === null) return;
    try {
      window.localStorage.setItem(
        SELECTED_HABITAT_STORAGE_KEY,
        String(selectedHabitatId),
      );
    } catch {
      // Ignore storage failures; selection still works in memory.
    }
  }, [selectedHabitatId]);

  const value: HabitatContextValue = {
    habitats,
    selectedHabitatId,
    setSelectedHabitatId,
    isLoading,
    error,
    refetch: fetchHabitats,
  };

  return (
    <HabitatContext.Provider value={value}>
      {children}
    </HabitatContext.Provider>
  );
}

export function useHabitat(): HabitatContextValue {
  const context = useContext(HabitatContext);
  if (context === undefined) {
    throw new Error(
      "useHabitat must be used within a HabitatProvider",
    );
  }
  return context;
}