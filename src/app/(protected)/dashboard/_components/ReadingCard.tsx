import type { EffectiveRange } from "@/lib/api/environmentProfileClient";
import type { Metric } from "@/lib/schemas/environmentProfile";
import { getBand, type BandLabel } from "@/lib/telemetry/bands";
import { METRIC_INFO } from "@/lib/telemetry/metrics";
import { DefaultRangesHint } from "./DefaultRangesHint";

/** Card styling per band; thresholds come from the habitat's effective range. */
const STATUS_STYLES: Record<BandLabel, { color: string; bg: string }> = {
  "Too Low": { color: "text-blue-600", bg: "bg-blue-50/40 border-blue-100" },
  Low: { color: "text-amber-600", bg: "bg-amber-50/40 border-amber-100" },
  Ideal: { color: "text-emerald-600", bg: "bg-emerald-50/40 border-emerald-100" },
  High: { color: "text-orange-600", bg: "bg-orange-50/40 border-orange-100" },
  Critical: { color: "text-red-600", bg: "bg-red-50/40 border-red-100" },
};

type Props = {
  metric: Metric;
  title: string;
  icon: string;
  value: number;
  /** The habitat's effective range for this metric; null shows no status. */
  range: EffectiveRange | null;
  /** Already formatted "last updated" time, or "—". */
  lastUpdated: string;
  /** Show the "Using default ranges" hint (once per row, not on every card). */
  showDefaultHint?: boolean;
};

/** Latest reading of one metric, with its band status when a range is known. */
export function ReadingCard({ metric, title, icon, value, range, lastUpdated, showDefaultHint = false }: Props) {
  const { unit, decimals } = METRIC_INFO[metric];
  const label = range ? getBand(value, range).label : null;
  const status = label ? { label, ...STATUS_STYLES[label] } : null;

  return (
    <div className={`p-6 rounded-2xl shadow-sm border-2 transition-shadow relative overflow-hidden min-h-[140px] hover:shadow-md flex flex-col justify-between ${status ? status.bg : "bg-white border-gray-100"}`}>
      {status && (
        <div className="absolute top-0 right-0 px-3 py-1 rounded-bl-xl text-[10px] font-bold uppercase tracking-wider bg-white/80 shadow-xs">
          <span className={status.color}>{status.label}</span>
        </div>
      )}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gaia-darkText/50 uppercase tracking-wider">{title}</span>
          <span className="text-lg" aria-hidden="true">{icon}</span>
        </div>
        <div className="flex items-baseline space-x-1 my-3">
          <span className="text-4xl font-extrabold text-gaia-greenDeep tracking-tight">{value.toFixed(decimals)}</span>
          <span className="text-lg text-gaia-darkText/60 font-semibold">{unit}</span>
        </div>
        {showDefaultHint && range?.source === "default" && <DefaultRangesHint />}
      </div>
      <span className="text-[10px] text-gray-400 font-medium tracking-wide">Last updated: {lastUpdated}</span>
    </div>
  );
}
