"use client";

import { animate, stagger } from "animejs";
import { useEffect, useRef } from "react";
import { demo, fmt, routeStats, totals } from "@/lib/data";
import { EASE, reducedMotion } from "@/lib/motion";
import { openRoute } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { CountUp } from "./count-up";
import { ArrowRight, BoxIcon, RouteIcon, StoreIcon, TruckIcon, WarehouseIcon } from "./icons";

const maxKg = Math.max(...Object.values(routeStats).map((s) => s.grossKg));

const kinds = Object.entries(
  demo.clients.reduce<Record<string, number>>((acc, c) => {
    acc[c.kind] = (acc[c.kind] ?? 0) + 1;
    return acc;
  }, {}),
).sort((a, b) => b[1] - a[1]);

export function Summary() {
  const dispatch = useAppDispatch();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || reducedMotion()) return;
    animate(root.querySelectorAll("[data-card]"), {
      opacity: [0, 1],
      y: [18, 0],
      duration: 700,
      ease: EASE,
      delay: stagger(80),
    });
    animate(root.querySelectorAll("[data-bar]"), {
      scaleX: [0, 1],
      duration: 1100,
      ease: "out(3)",
      delay: stagger(90, { start: 300 }),
    });
  }, []);

  const kpis = [
    { label: "Entregas del día", value: totals.deliveries, Icon: StoreIcon },
    { label: "Rutas", value: totals.routes, Icon: RouteIcon },
    { label: "Kilos a despachar", value: totals.grossKg, suffix: " kg", Icon: TruckIcon },
    { label: "Líneas de picking", value: totals.lines, Icon: BoxIcon },
  ];

  return (
    <div ref={ref} className="bg-dots flex-1 px-4 py-5 sm:px-6 sm:py-6">
      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(({ label, value, suffix, Icon }) => (
          <div key={label} data-card className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex items-center justify-between text-muted">
              <span className="text-sm">{label}</span>
              <Icon className="size-5" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold sm:text-4xl">
              <CountUp value={value} suffix={suffix} />
            </p>
          </div>
        ))}
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section data-card className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Carga por ruta</h2>
            <span className="text-xs text-muted">kilos brutos</span>
          </div>
          <ul className="mt-5 space-y-4">
            {demo.routes.map((r) => {
              const s = routeStats[r.code];
              return (
                <li key={r.code}>
                  <button
                    type="button"
                    onClick={() => dispatch(openRoute(r.code))}
                    className="group block w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2 font-semibold">
                        <span className="size-2.5 rounded-full" style={{ background: r.color }} />
                        {r.name}
                        <span className="font-mono text-xs font-normal text-muted">{r.code}</span>
                      </span>
                      <span className="tabular text-muted">
                        {s.stops} paradas · <span className="text-fg">{fmt(s.grossKg)} kg</span>
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-2">
                      <div
                        data-bar
                        className="h-full origin-left rounded-full transition-[filter] group-hover:brightness-125"
                        style={{ width: `${(s.grossKg / maxKg) * 100}%`, background: r.color }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="grid gap-5">
          <section data-card className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-fg text-bg">
                <WarehouseIcon className="size-5" />
              </span>
              <div>
                <h2 className="font-display font-bold">{demo.depot.name}</h2>
                <p className="text-sm text-muted">Salida de todas las rutas · {demo.depot.place}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dispatch(openRoute(demo.routes[0].code))}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-transform hover:-translate-y-0.5"
            >
              Ver las rutas en el mapa <ArrowRight className="size-4" />
            </button>
          </section>

          <section data-card className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-bold">Clientes por tipo</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {kinds.map(([kind, n]) => (
                <li key={kind} className="rounded-full border border-line bg-bg/50 px-3 py-1.5 text-sm">
                  {kind} <span className="tabular ml-1 font-semibold text-accent">{n}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
