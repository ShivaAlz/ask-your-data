import { useCallback, useEffect, useRef } from "react";
import { PERIODS } from "../data/periods";

const PLAY_STEP_MS = 1200;
const GLIDE_MS = 260;
// A slow frame counts as this much at most, so the thumb waits for the charts instead of jumping ahead.
const MAX_FRAME_MS = 34;

// The first stop is "All", so a period sits one stop to the right of its index.
const stopOf = (period: number | null) => (period === null ? 0 : period + 1);
const periodOf = (stop: number) => (stop === 0 ? null : stop - 1);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type DecadeSliderProps = {
  period: number | null;
  isPlaying: boolean;
  valueText: string;
  onPeriodChange: (period: number | null) => void;
  // Someone took the slider themselves.
  onGrab: () => void;
};

// A range input whose thumb glides between the decades instead of jumping. The thumb is moved directly on the
// input, frame by frame, so the charts only render again when the decade changes.
export const DecadeSlider = ({ period, isPlaying, valueText, onPeriodChange, onGrab }: DecadeSliderProps) => {
  const input = useRef<HTMLInputElement>(null);
  const thumb = useRef(stopOf(period));
  const frame = useRef(0);
  const dragging = useRef(false);
  const stop = stopOf(period);

  const place = useCallback((value: number) => {
    thumb.current = value;
    const node = input.current!;
    // Whole steps when the thumb rests, so the arrow keys move by one decade.
    node.step = Number.isInteger(value) ? "1" : "any";
    node.value = String(value);
  }, []);

  const glide = useCallback(
    (to: number, duration: number, ease: (t: number) => number, onArrive?: () => void) => {
      cancelAnimationFrame(frame.current);
      const from = thumb.current;
      let elapsed = 0;
      let previous: number | null = null;
      const tick = (now: number) => {
        elapsed += previous === null ? 0 : Math.min(now - previous, MAX_FRAME_MS);
        previous = now;
        const progress = Math.min(1, elapsed / duration);
        place(progress === 1 ? to : from + (to - from) * ease(progress));
        if (progress < 1) frame.current = requestAnimationFrame(tick);
        else onArrive?.();
      };
      frame.current = requestAnimationFrame(tick);
    },
    [place],
  );

  useEffect(() => {
    if (dragging.current) return;
    if (prefersReducedMotion()) {
      place(stop);
      if (!isPlaying) return;
      const timer = setTimeout(() => onPeriodChange(periodOf(stop + 1)), PLAY_STEP_MS);
      return () => clearTimeout(timer);
    }
    const playOn = () => glide(stop + 1, PLAY_STEP_MS, (t) => t, () => onPeriodChange(periodOf(stop + 1)));
    if (thumb.current !== stop) glide(stop, GLIDE_MS, easeOut, isPlaying ? playOn : undefined);
    else if (isPlaying) playOn();
    return () => cancelAnimationFrame(frame.current);
  }, [stop, isPlaying, glide, place, onPeriodChange]);

  const startDrag = () => {
    cancelAnimationFrame(frame.current);
    dragging.current = true;
    input.current!.step = "any";
    onGrab();
    const release = () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      dragging.current = false;
      if (input.current) glide(Math.round(thumb.current), prefersReducedMotion() ? 1 : GLIDE_MS, easeOut);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  };

  return (
    <div className="decade-slider">
      <input
        ref={input}
        type="range"
        min={0}
        max={PERIODS.length}
        defaultValue={stop}
        aria-label="Decade the studies were published"
        aria-valuetext={valueText}
        onPointerDown={startDrag}
        onKeyDown={(event) => {
          if (event.key === "Tab") return;
          // Finish any glide first, so the key counts from the current decade.
          cancelAnimationFrame(frame.current);
          place(stop);
          onGrab();
        }}
        onChange={(event) => {
          const value = Number(event.target.value);
          if (dragging.current) thumb.current = value;
          onPeriodChange(periodOf(Math.round(value)));
        }}
      />
      <div className="decade-ticks" aria-hidden="true">
        {["All", ...PERIODS.map((item) => item.short)].map((label, index) => (
          <span key={label} className={index === stop ? "is-current" : undefined}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
};
