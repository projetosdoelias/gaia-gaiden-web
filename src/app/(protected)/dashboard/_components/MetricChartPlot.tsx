"use client";

import { useMemo, type KeyboardEvent, type PointerEvent } from "react";
import type { TelemetrySeriesResponse } from "@/lib/api/telemetryClient";
import type { Metric } from "@/lib/schemas/environmentProfile";
import type { BandTone, Thresholds } from "@/lib/telemetry/bands";
import { useElementWidth } from "./useElementWidth";
import { MARGIN, buildChartModel, nearestIndex } from "./metricChartModel";
import { MetricChartTooltip, TOOLTIP_WIDTH } from "./MetricChartTooltip";

/** Compact height, so three charts stack in one card. */
export const CHART_HEIGHT = 170;

/** Static class names so Tailwind can see them. */
const BAND_FILL: Record<BandTone, string> = {
  critical: "fill-gaia-alert-critical/10",
  warning: "fill-gaia-alert-warning/10",
  ideal: "fill-gaia-alert-success/15",
};

type Props = {
  metric: Metric;
  series: TelemetrySeriesResponse;
  /** Habitat's range for this metric (bands); null draws no bands. */
  range: Thresholds | null;
  label: string;
  /** Hovered time (epoch ms) shared by every chart of the card; null hides the crosshair. */
  hoverTime: number | null;
  /** Reports a hovered time from this chart, or null when the pointer/focus leaves it. */
  onHover: (time: number | null) => void;
};

/** The SVG chart: bands, axes, min–max area, line, points, crosshair and tooltip. */
export function MetricChartPlot({ metric, series, range, label, hoverTime, onHover }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const model = useMemo(
    () => buildChartModel(series, metric, range, width, CHART_HEIGHT),
    [series, metric, range, width],
  );

  const active = model && hoverTime !== null ? nearestIndex(model.points, hoverTime) : -1;
  const point = model && active >= 0 ? model.points[active] : undefined;

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    if (!model) return;
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    onHover(model.timeAt(px));
  }

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (!model || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const last = model.points.length - 1;
    const step = event.key === "ArrowLeft" ? -1 : 1;
    const next = active < 0 ? last : Math.min(last, Math.max(0, active + step));
    onHover(model.points[next].time);
  }

  return (
    <div ref={ref} className="relative w-full" style={{ height: CHART_HEIGHT }}>
      {model && (
        <svg
          width={width}
          height={CHART_HEIGHT}
          role="img"
          aria-label={label}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onBlur={() => onHover(null)}
          className="rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gaia-greenMint"
        >
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {model.bands.map((band) => (
              <g key={band.label}>
                <rect y={band.y} width={model.innerWidth} height={band.height} className={BAND_FILL[band.tone]} />
                <text x={model.innerWidth + 6} y={band.y + band.height / 2} dy="0.32em" className="fill-gaia-darkText/60 text-[10px]">
                  {band.label}
                </text>
              </g>
            ))}

            {model.yTicks.map((tick) => (
              <text key={tick.label} x={-6} y={tick.y} dy="0.32em" textAnchor="end" className="fill-gray-400 font-mono text-[10px]">
                {tick.label}
              </text>
            ))}
            {model.xTicks.map((tick) => (
              <text key={tick.x} x={tick.x} y={model.innerHeight + 18} textAnchor="middle" className="fill-gray-400 text-[10px]">
                {tick.label}
              </text>
            ))}
            <line x1={0} x2={model.innerWidth} y1={model.innerHeight} y2={model.innerHeight} className="stroke-gray-200" />

            {model.areas.map((d, i) => (
              <path key={i} d={d} className="fill-gaia-greenDeep/10 stroke-none" />
            ))}
            {point && (
              <line x1={point.x} x2={point.x} y1={0} y2={model.innerHeight} className="stroke-gaia-greenDeep/30" strokeDasharray="3 3" />
            )}
            {model.segments.map((d, i) => (
              <path key={i} d={d} className="fill-none stroke-gaia-greenDeep" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {model.points.map((p, i) => (
              <circle
                key={p.bucketStart}
                cx={p.x}
                cy={p.y}
                r={i === active ? 5 : 2.5}
                className="fill-gaia-greenDeep stroke-white"
                strokeWidth={i === active ? 2 : 1}
              />
            ))}

            {/* Hit area for mouse, touch and pen; vertical scrolling still works. */}
            <rect
              width={model.innerWidth}
              height={model.innerHeight}
              fill="transparent"
              style={{ touchAction: "pan-y" }}
              onPointerMove={onPointerMove}
              onPointerDown={onPointerMove}
              // On touch, keep the tooltip after the finger lifts; it clears on blur.
              onPointerLeave={(event) => event.pointerType !== "touch" && onHover(null)}
            />
          </g>
        </svg>
      )}

      {model && point && (
        <MetricChartTooltip
          metric={metric}
          point={point}
          bucket={series.bucket}
          timeZone={series.tz}
          left={Math.min(Math.max(0, MARGIN.left + point.x - TOOLTIP_WIDTH / 2), width - TOOLTIP_WIDTH)}
        />
      )}
    </div>
  );
}
