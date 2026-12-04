"use client";

import { useId, useRef, useState } from "react";
import Modal from "@/components/Modal";
import { apiJson, SessionExpiredError } from "@/lib/api/clientFetch";
import type { EnvironmentProfile } from "@/lib/api/environmentProfileClient";
import { errorMessage } from "@/lib/api/errorMessage";
import { dangerButtonClass, secondaryButtonClass } from "./styles";

type Props = {
  profile: EnvironmentProfile;
  onClose: () => void;
  onDeleted: () => void;
};

export default function DeleteProfileDialog({ profile, onClose, onDeleted }: Props) {
  const titleId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deletingRef = useRef(false);

  async function handleDelete() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setIsDeleting(true);
    setError(null);
    try {
      await apiJson<void>(`/api/environment-profiles/${profile.id}`, { method: "DELETE" });
      onDeleted();
    } catch (err) {
      // Session end is already redirecting to /login: no error flash.
      if (err instanceof SessionExpiredError) return;
      setError(errorMessage(err, "Failed to delete the profile."));
      deletingRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <Modal labelledBy={titleId} onClose={onClose} isBusy={isDeleting}>
      <h3 id={titleId} className="text-lg font-bold text-gaia-darkText">
        Delete Profile
      </h3>
      <p className="text-sm text-gaia-darkText/70">
        Are you sure you want to delete this profile? Habitats using it will fall back to the
        default ranges.
      </p>
      <blockquote className="text-sm font-medium text-gaia-darkText border-l-2 border-gray-200 pl-3 break-words">
        {profile.name}
      </blockquote>
      {error && (
        <p role="alert" className="text-xs text-gaia-alert-critical">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button type="button" data-autofocus onClick={onClose} disabled={isDeleting} className={secondaryButtonClass}>
          Cancel
        </button>
        <button type="button" onClick={handleDelete} disabled={isDeleting} className={dangerButtonClass}>
          {isDeleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </Modal>
  );
}
