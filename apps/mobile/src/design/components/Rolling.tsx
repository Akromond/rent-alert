import { useEffect, useRef, useState } from 'react';
import { useComfort } from '@/features/comfort/store';

/** A number that rolls smoothly to its new value (instantly when Calm motion is on). */
export function useRollingNumber(target: number, durationMs = 520): number {
  const calm = useComfort((s) => s.calmMotion);
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (calm) {
      from.current = target;
      return;
    }
    const start = from.current;
    let raf = 0;
    let t0: number | null = null;
    const step = (ts: number) => {
      if (t0 === null) t0 = ts;
      const k = Math.min(1, (ts - t0) / durationMs);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = k < 1 ? Math.round((start + (target - start) * eased) / 10) * 10 : target;
      setValue(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, calm, durationMs]);
  return calm ? target : value;
}
