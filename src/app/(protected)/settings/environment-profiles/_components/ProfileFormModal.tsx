"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import { ApiError, apiJson, SessionExpiredError } from "@/lib/api/clientFetch";
import type { EnvironmentProfile, MetricRange } from "@/lib/api/environmentProfileClient";
import { errorMessage } from "@/lib/api/errorMessage";
import {
  METRICS,
  PROFILE_DESCRIPTION_MAX,
  PROFILE_NAME_MAX,
  THRESHOLD_KEYS,
  profileFormSchema,
  toProfileFormErrors,
  type Metric,
  type ProfileFormErrors,
  type ThresholdKey,
  type UpdateProfileInput,
} from "@/lib/schemas/environmentProfile";
import { findRange } from "@/lib/telemetry/bands";
import { METRIC_INFO } from "@/lib/telemetry/metrics";
import {
  fieldErrorClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./styles";

type Props = {
  onClose: () => void;
  onSaved: (profile: EnvironmentProfile) => void;
} & ({ mode: "create"; profile?: undefined } | { mode: "edit"; profile: EnvironmentProfile });

type Row = { included: boolean; values: Record<ThresholdKey, string> };
type FormState = { name: string; description: string; rows: Record<Metric, Row> };

const THRESHOLD_LABELS: Record<ThresholdKey, string> = {
  lowMin: "Too low below",
  idealMin: "Ideal from",
  idealMax: "Ideal to",
  highMax: "Critical above",
};

function toValues(range: MetricRange | null): Record<ThresholdKey, string> {
  return Object.fromEntries(
    THRESHOLD_KEYS.map((key) => [key, range ? String(range[key]) : ""]),
  ) as Record<ThresholdKey, string>;
}

/**
 * Create: every metric is included and prefilled with the defaults.
 * Edit: the profile's metrics are included; the others start unchecked,
 * prefilled with the defaults in case the user adds them.
 */
function initialState(defaults: MetricRange[], profile?: EnvironmentProfile): FormState {
  const rows = Object.fromEntries(
    METRICS.map((metric) => {
      const own = profile ? findRange(profile.ranges, metric) : null;
      return [
        metric,
        {
          included: profile ? own !== null : true,
          values: toValues(own ?? findRange(defaults, metric)),
        },
      ];
    }),
  ) as Record<Metric, Row>;
  return { name: profile?.name ?? "", description: profile?.description ?? "", rows };
}

/** Number from an input string; empty or invalid becomes NaN (rejected by Zod). */
function toNumber(value: string): number {
  return value.trim() === "" ? NaN : Number(value);
}

function toRanges(rows: FormState["rows"]): MetricRange[] {
  return METRICS.filter((metric) => rows[metric].included).map((metric) => ({
    metric,
    lowMin: toNumber(rows[metric].values.lowMin),
    idealMin: toNumber(rows[metric].values.idealMin),
    idealMax: toNumber(rows[metric].values.idealMax),
    highMax: toNumber(rows[metric].values.highMax),
  }));
}

type DefaultsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; defaults: MetricRange[] };

/** Loads the system defaults, then renders the form prefilled with them. */
export default function ProfileFormModal(props: Props) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const [retry, setRetry] = useState(0);
  const [defaults, setDefaults] = useState<DefaultsState>({ status: "loading" });
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiJson<MetricRange[]>("/api/environment-profiles/defaults", {
      signal: controller.signal,
    })
      .then((data) => setDefaults({ status: "ready", defaults: data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted || err instanceof SessionExpiredError) return;
        setDefaults({ status: "error", message: errorMessage(err, "Could not load the default ranges.") });
      });
    return () => controller.abort();
  }, [retry]);

  return (
    <Modal labelledBy={titleId} onClose={props.onClose} isBusy={isBusy} size="lg">
      <h3 id={titleId} className="text-lg font-bold text-gaia-greenDeep">
        {props.mode === "create" ? "New Environment Profile" : "Edit Environment Profile"}
      </h3>

      {defaults.status === "loading" && (
        <div className="space-y-3 animate-pulse" role="status">
          <span className="sr-only">Loading default ranges…</span>
          <div className="h-9 rounded-xl bg-gaia-bg" />
          <div className="h-16 rounded-xl bg-gaia-bg" />
          {METRICS.map((m) => (
            <div key={m} className="h-20 rounded-xl bg-gaia-bg" />
          ))}
        </div>
      )}

      {defaults.status === "error" && (
        <div role="alert" className="space-y-2 text-center">
          <p className="text-sm text-gaia-darkText">{defaults.message}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={props.onClose} className={secondaryButtonClass}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setDefaults({ status: "loading" });
                setRetry((n) => n + 1);
              }}
              className={primaryButtonClass}
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {defaults.status === "ready" && (
        <ProfileForm {...props} uid={uid} defaults={defaults.defaults} onBusyChange={setIsBusy} />
      )}
    </Modal>
  );
}

type FormProps = Props & {
  uid: string;
  defaults: MetricRange[];
  /** Lets the modal block Escape while a request is in flight. */
  onBusyChange: (busy: boolean) => void;
};

function ProfileForm(props: FormProps) {
  const { mode, profile, onClose, onSaved, uid, defaults, onBusyChange } = props;
  const [original] = useState(() => initialState(defaults, profile));
  const [values, setValues] = useState<FormState>(original);
  const [errors, setErrors] = useState<ProfileFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);

  // The modal focused its skeleton on open; focus the first field once shown.
  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  useEffect(() => {
    onBusyChange(isSubmitting);
  }, [isSubmitting, onBusyChange]);

  const id = (field: string) => `${uid}-${field.replace(".", "-")}`;

  const clearError = (...fields: string[]) =>
    setErrors((prev) => {
      const next = { ...prev };
      for (const f of fields) delete next[f];
      return next;
    });

  const setText = (field: "name" | "description", value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    clearError(field);
  };

  const setThreshold = (metric: Metric, key: ThresholdKey, value: string) => {
    setValues((prev) => ({
      ...prev,
      rows: {
        ...prev.rows,
        [metric]: { ...prev.rows[metric], values: { ...prev.rows[metric].values, [key]: value } },
      },
    }));
    clearError(`${metric}.${key}`);
  };

  const setIncluded = (metric: Metric, included: boolean) => {
    setValues((prev) => ({
      ...prev,
      rows: { ...prev.rows, [metric]: { ...prev.rows[metric], included } },
    }));
    clearError("ranges", ...THRESHOLD_KEYS.map((key) => `${metric}.${key}`));
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingRef.current) return;

    const ranges = toRanges(values.rows);
    const description = values.description.trim();
    const parsed = profileFormSchema.safeParse({
      name: values.name,
      description: description || undefined,
      ranges,
    });
    if (!parsed.success) {
      setErrors(toProfileFormErrors(parsed.error, ranges));
      return;
    }

    let url = "/api/environment-profiles";
    let method: "POST" | "PATCH" = "POST";
    let body: unknown = parsed.data;

    if (mode === "edit") {
      // Send only what changed. `ranges` replaces all ranges in the backend.
      const diff: UpdateProfileInput = {};
      if (parsed.data.name !== original.name.trim()) diff.name = parsed.data.name;
      if (description !== original.description.trim()) {
        diff.description = description === "" ? null : description;
      }
      if (JSON.stringify(parsed.data.ranges) !== JSON.stringify(toRanges(original.rows))) {
        diff.ranges = parsed.data.ranges;
      }
      if (Object.keys(diff).length === 0) {
        onClose();
        return;
      }
      url = `/api/environment-profiles/${profile.id}`;
      method = "PATCH";
      body = diff;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setServerError(null);
    try {
      const saved = await apiJson<EnvironmentProfile>(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      onSaved(saved);
    } catch (err) {
      // Session end is already redirecting to /login: no error flash.
      if (err instanceof SessionExpiredError) return;
      const message = errorMessage(err, "Failed to save the profile.");
      // 409 = duplicate name: point at the field too.
      if (err instanceof ApiError && err.status === 409) setErrors({ name: message });
      setServerError(message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const fieldError = (field: string) =>
    errors[field] ? (
      <p id={`${id(field)}-error`} className={fieldErrorClass}>
        {errors[field]}
      </p>
    ) : null;

  const describedBy = (field: string) => (errors[field] ? `${id(field)}-error` : undefined);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor={id("name")} className={labelClass}>
          Name
          <span className="text-gaia-alert-critical" aria-hidden="true"> *</span>
        </label>
        <input
          id={id("name")}
          ref={nameRef}
          type="text"
          value={values.name}
          onChange={(e) => setText("name", e.target.value)}
          maxLength={PROFILE_NAME_MAX}
          placeholder="e.g. Vegetative stage"
          required
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy("name")}
          className={inputClass}
        />
        {fieldError("name")}
      </div>

      <div>
        <label htmlFor={id("description")} className={labelClass}>
          Description
        </label>
        <textarea
          id={id("description")}
          value={values.description}
          onChange={(e) => setText("description", e.target.value)}
          rows={2}
          maxLength={PROFILE_DESCRIPTION_MAX}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy("description")}
          className={`${inputClass} resize-none`}
        />
        {fieldError("description")}
      </div>

      <fieldset className="space-y-3" aria-describedby={errors.ranges ? `${uid}-ranges-hint ${id("ranges")}-error` : `${uid}-ranges-hint`}>
        <legend className="text-xs font-medium text-gaia-darkText/70">Target ranges</legend>
        <p id={`${uid}-ranges-hint`} className="text-xs text-gaia-darkText/50">
          Values must increase from left to right. Unchecked metrics use the default ranges.
        </p>
        {METRICS.map((metric) => {
          const row = values.rows[metric];
          const info = METRIC_INFO[metric];
          return (
            <div key={metric} className="rounded-xl border border-gray-100 p-3 space-y-2">
              <label className="flex min-h-10 items-center gap-2 text-sm font-semibold text-gaia-greenDeep">
                <input
                  type="checkbox"
                  checked={row.included}
                  onChange={(e) => setIncluded(metric, e.target.checked)}
                  className="h-4 w-4 accent-gaia-greenDeep"
                />
                {info.label} <span className="font-normal text-gaia-darkText/50">({info.unit})</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {THRESHOLD_KEYS.map((key) => {
                  const field = `${metric}.${key}`;
                  return (
                    <div key={key}>
                      <label htmlFor={id(field)} className={labelClass}>
                        {THRESHOLD_LABELS[key]}
                      </label>
                      <input
                        id={id(field)}
                        type="number"
                        inputMode="decimal"
                        step={info.step}
                        value={row.values[key]}
                        onChange={(e) => setThreshold(metric, key, e.target.value)}
                        disabled={!row.included}
                        aria-invalid={errors[field] ? true : undefined}
                        aria-describedby={describedBy(field)}
                        className={inputClass}
                      />
                      {fieldError(field)}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {fieldError("ranges")}
      </fieldset>

      {serverError && (
        <p role="alert" className="text-xs text-gaia-alert-critical">
          {serverError}
        </p>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button type="button" onClick={onClose} disabled={isSubmitting} className={secondaryButtonClass}>
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
          {mode === "create"
            ? isSubmitting
              ? "Creating…"
              : "Create"
            : isSubmitting
              ? "Saving…"
              : "Save"}
        </button>
      </div>
    </form>
  );
}
