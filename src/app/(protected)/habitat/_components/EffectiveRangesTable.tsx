import type { EffectiveRange } from "@/lib/api/environmentProfileClient";
import { METRICS } from "@/lib/schemas/environmentProfile";
import { findRange } from "@/lib/telemetry/bands";
import { METRIC_INFO } from "@/lib/telemetry/metrics";

/** Read-only view of the ranges the habitat uses now, and where each comes from. */
export default function EffectiveRangesTable({ ranges }: { ranges: EffectiveRange[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <caption className="sr-only">Effective target ranges</caption>
        <thead>
          <tr className="text-left text-gaia-darkText/50">
            <th scope="col" className="py-2 pr-3 font-medium">Metric</th>
            <th scope="col" className="py-2 pr-3 font-medium text-right">Too low below</th>
            <th scope="col" className="py-2 pr-3 font-medium text-right">Ideal</th>
            <th scope="col" className="py-2 pr-3 font-medium text-right">Critical above</th>
            <th scope="col" className="py-2 font-medium text-right">Source</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {METRICS.map((metric) => {
            const range = findRange(ranges, metric);
            const { label, unit, decimals } = METRIC_INFO[metric];
            const fmt = (v: number) => v.toFixed(decimals);
            return (
              <tr key={metric}>
                <th scope="row" className="py-2 pr-3 text-left font-semibold text-gaia-greenDeep">
                  {label} <span className="font-normal text-gaia-darkText/50">({unit})</span>
                </th>
                {range ? (
                  <>
                    <td className="py-2 pr-3 text-right">{fmt(range.lowMin)}</td>
                    <td className="py-2 pr-3 text-right font-semibold">
                      {fmt(range.idealMin)}–{fmt(range.idealMax)}
                    </td>
                    <td className="py-2 pr-3 text-right">{fmt(range.highMax)}</td>
                    <td className="py-2 text-right">
                      {range.source === "profile" ? (
                        <span className="rounded-full bg-gaia-greenSignal px-2 py-0.5 text-[10px] font-semibold text-gaia-greenDeep">
                          Profile
                        </span>
                      ) : (
                        <span className="text-gaia-darkText/50">Default</span>
                      )}
                    </td>
                  </>
                ) : (
                  <td colSpan={4} className="py-2 text-right text-gaia-darkText/40">
                    Not available
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
