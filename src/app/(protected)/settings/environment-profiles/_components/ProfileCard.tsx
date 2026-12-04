import type { EnvironmentProfile } from "@/lib/api/environmentProfileClient";
import { METRICS } from "@/lib/schemas/environmentProfile";
import { findRange } from "@/lib/telemetry/bands";
import { METRIC_INFO, formatIdealWindow } from "@/lib/telemetry/metrics";
import { dangerOutlineButtonClass, secondaryButtonClass } from "./styles";

type Props = {
  profile: EnvironmentProfile;
  onEdit: () => void;
  onDelete: () => void;
};

/** One profile: name, description and the ideal window per metric. */
export default function ProfileCard({ profile, onEdit, onDelete }: Props) {
  return (
    <article className="h-full flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 p-4 gap-3">
      <div className="min-w-0">
        <h3 className="font-bold text-gaia-greenDeep truncate">{profile.name}</h3>
        {profile.description ? (
          <p className="text-xs text-gaia-darkText/70 line-clamp-2 whitespace-pre-line break-words">
            {profile.description}
          </p>
        ) : (
          <p className="text-xs text-gaia-darkText/40 italic">No description</p>
        )}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        {METRICS.map((metric) => {
          const range = findRange(profile.ranges, metric);
          return (
            <div key={metric} className="contents">
              <dt className="text-gaia-darkText/60">{METRIC_INFO[metric].label}</dt>
              <dd className="text-right">
                {range ? (
                  <span className="font-semibold text-gaia-darkText">
                    {formatIdealWindow(metric, range)}{" "}
                    <span className="font-normal text-gaia-darkText/50">ideal</span>
                  </span>
                ) : (
                  <span className="text-gaia-darkText/40">Default</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <div className="mt-auto flex gap-2 pt-1">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${profile.name}`}
          className={`flex-1 ${secondaryButtonClass}`}
        >
          Edit
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${profile.name}`}
          className={`flex-1 ${dangerOutlineButtonClass}`}
        >
          Delete
        </button>
      </div>
    </article>
  );
}
