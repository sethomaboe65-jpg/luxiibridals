'use client';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

/** Moves through a list by itself. Stops for hover, keyboard focus, the pause button and reduced motion. */
export function useAutoplay(count: number, seconds: number) {
  const calm = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState<boolean | null>(null);
  const [resting, setResting] = useState(false);
  const playing = count > 1 && !(stopped ?? Boolean(calm));
  useEffect(() => {
    if (!playing || resting) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), seconds * 1000);
    return () => clearTimeout(t);
  }, [playing, resting, index, count, seconds]);
  return {
    index, playing, moving: playing && !resting,
    go: (i: number) => setIndex((i + count) % count),
    toggle: () => setStopped(playing),
    rest: {
      onMouseEnter: () => setResting(true), onMouseLeave: () => setResting(false),
      onFocus: () => setResting(true), onBlur: () => setResting(false),
    },
  };
}
