'use client';

import { useEffect, useRef, useState } from 'react';

/* Counts a figure up from 0 when it first appears: "3,484", "KES 18.4M",
   "96.4%". Text that isn't a number (like "*********") is shown as is.
   Screen readers get the final value straight away. */
const NUMBER = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/;

export function CountUp({ value, duration = 700 }: { value: string; duration?: number }) {
  const match = NUMBER.exec(value);
  const [shown, setShown] = useState(match ? value.replace(match[2], '0') : value);
  const done = useRef(false);

  useEffect(() => {
    if (!match || done.current) {
      setShown(value);
      return;
    }
    done.current = true;
    const [, prefix, num, suffix] = match;
    const target = Number(num.replace(/,/g, ''));
    const decimals = num.includes('.') ? num.split('.')[1].length : 0;
    const grouped = num.includes(',');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(value);
      return;
    }

    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const n = target * eased;
      const text = grouped
        ? n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : n.toFixed(decimals);
      setShown(t < 1 ? `${prefix}${text}${suffix}` : value);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <>
      <span aria-hidden className="tabular-nums">
        {shown}
      </span>
      <span className="sr-only">{value}</span>
    </>
  );
}
