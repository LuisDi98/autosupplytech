"use client";

import { animate } from "animejs";
import { useEffect, useRef } from "react";
import { fmt } from "@/lib/data";
import { reducedMotion } from "@/lib/motion";

/** Número que cuenta desde cero hasta su valor. Sin JavaScript o con movimiento reducido muestra el valor final. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const counter = { v: 0 };
    const anim = animate(counter, {
      v: [0, value],
      duration: 1400,
      ease: "out(4)",
      onUpdate: () => {
        el.textContent = `${fmt(Math.round(counter.v))}${suffix}`;
      },
    });
    return () => {
      anim.pause();
      el.textContent = `${fmt(value)}${suffix}`;
    };
  }, [value, suffix]);

  return (
    <span ref={ref} className="tabular">
      {fmt(value)}
      {suffix}
    </span>
  );
}
