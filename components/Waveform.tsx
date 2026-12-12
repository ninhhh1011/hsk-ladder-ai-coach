"use client";

import React from "react";

interface WaveformProps {
  active?: boolean;
  levels?: number[];
  bars?: number;
  variant?: "hero" | "mini" | "recorder";
  colorClass?: string;
  className?: string;
}

const STATIC_PATTERN = [0.28, 0.52, 0.85, 0.45, 0.96, 0.64, 0.35, 0.78, 0.92, 0.48, 0.7, 0.36];

export default function Waveform({
  active = false,
  levels,
  bars = 10,
  variant = "recorder",
  colorClass,
  className = "",
}: WaveformProps) {
  const heightPx = variant === "mini" ? 18 : variant === "hero" ? 46 : 30;
  const barWidthClass = variant === "mini" ? "w-[2.5px]" : variant === "hero" ? "w-[3.5px]" : "w-[3px]";
  const gapClass = variant === "mini" ? "gap-[2.5px]" : "gap-[3.5px]";

  const resolvedColor =
    colorClass ||
    (active
      ? "bg-gradient-to-t from-[#E86B4D] to-[#F15A24]"
      : "bg-[#D9C8BC]");

  return (
    <div
      className={`inline-flex items-center justify-center ${gapClass} ${className}`}
      style={{ height: `${heightPx}px` }}
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const liveLevel = levels && levels.length > 0 ? levels[idx % levels.length] : null;
        const baseRatio = STATIC_PATTERN[idx % STATIC_PATTERN.length];
        const ratio = active
          ? liveLevel !== null
            ? Math.max(0.22, liveLevel)
            : baseRatio
          : Math.max(0.22, baseRatio * 0.55);

        const useCssKeyframes = active && liveLevel === null;

        return (
          <span
            key={idx}
            className={`rounded-full transition-all duration-100 ${barWidthClass} ${resolvedColor}`}
            style={{
              height: useCssKeyframes
                ? `${Math.round(heightPx * Math.max(0.45, baseRatio))}px`
                : `${Math.max(4, Math.round(heightPx * ratio))}px`,
              animation: useCssKeyframes
                ? `waveBar ${0.55 + (idx % 5) * 0.11}s ease-in-out ${(idx * 0.07).toFixed(2)}s infinite`
                : undefined,
              transformOrigin: "center",
            }}
          />
        );
      })}
    </div>
  );
}
