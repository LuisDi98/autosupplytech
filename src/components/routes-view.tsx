"use client";

import { animate, stagger } from "animejs";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { clientsByCode, demo, fmt, routeStats, type RouteGeometry } from "@/lib/data";
import { EASE, reducedMotion } from "@/lib/motion";
import { selectRoute, showClient } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { PlayIcon } from "./icons";

const RouteMap = dynamic(() => import("./route-map").then((m) => m.RouteMap), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-surface" aria-label="Cargando mapa" />,
});

export function RoutesView() {
  const route = useAppSelector((s) => s.ui.route);
  const focus = useAppSelector((s) => s.ui.focusClient);
  const dispatch = useAppDispatch();
  const [geo, setGeo] = useState<Record<string, RouteGeometry> | null>(null);
  const [replay, setReplay] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/routes.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: Record<string, RouteGeometry> | null) => {
        if (alive) setGeo(json ?? {});
      })
      .catch(() => alive && setGeo({}));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!listRef.current || reducedMotion()) return;
    animate(listRef.current.querySelectorAll("li"), {
      opacity: [0, 1],
      x: [-12, 0],
      duration: 500,
      ease: EASE,
      delay: stagger(35),
    });
  }, [route]);

  const r = demo.routes.find((x) => x.code === route) ?? demo.routes[0];
  const stats = routeStats[r.code];
  const g = geo?.[r.code];

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:relative lg:h-[calc(100dvh-65px)]">
      <div className="relative h-[52vh] min-h-[320px] lg:absolute lg:inset-0 lg:h-auto">
        {geo ? (
          <RouteMap geo={geo} route={r.code} focus={focus} replay={replay} onSelect={(c) => dispatch(selectRoute(c))} />
        ) : (
          <div className="size-full animate-pulse bg-surface" aria-label="Cargando mapa" />
        )}
      </div>

      <aside className="relative z-[500] flex flex-col gap-3 p-4 sm:p-6 lg:absolute lg:top-4 lg:left-4 lg:max-h-[calc(100%-2rem)] lg:w-[360px] lg:p-0">
        <div className="rounded-2xl border border-line bg-surface/95 p-3 shadow-2xl backdrop-blur-md">
          <p className="px-1 pb-2 text-xs font-semibold text-muted">Elegí una ruta</p>
          <div className="grid grid-cols-3 gap-1.5">
            {demo.routes.map((x) => (
              <button
                key={x.code}
                type="button"
                onClick={() => dispatch(selectRoute(x.code))}
                aria-pressed={x.code === r.code}
                className={`rounded-lg border px-2 py-2 text-left text-xs transition-colors ${
                  x.code === r.code ? "border-fg bg-surface-2" : "border-line hover:border-muted"
                }`}
              >
                <span className="flex items-center gap-1.5 font-mono font-semibold">
                  <span className="size-2 rounded-full" style={{ background: x.color }} />
                  {x.code}
                </span>
                <span className="mt-0.5 block truncate text-muted">{x.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex min-h-0 flex-col rounded-2xl border border-line bg-surface/95 shadow-2xl backdrop-blur-md">
          <div className="border-b border-line p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-muted">
                  {r.code} · transporte {r.transport}
                </p>
                <h2 className="mt-1 font-display text-lg font-bold">{r.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setReplay((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-ink"
              >
                <PlayIcon className="size-3.5" /> Recorrido
              </button>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-bg/60 py-2">
                <dt className="text-[11px] text-muted">Paradas</dt>
                <dd className="tabular font-semibold">{stats.stops}</dd>
              </div>
              <div className="rounded-lg bg-bg/60 py-2">
                <dt className="text-[11px] text-muted">Carga</dt>
                <dd className="tabular font-semibold">{fmt(stats.grossKg)} kg</dd>
              </div>
              <div className="rounded-lg bg-bg/60 py-2">
                <dt className="text-[11px] text-muted">Distancia</dt>
                <dd className="tabular font-semibold">{g?.km ? `${fmt(g.km)} km` : "—"}</dd>
              </div>
            </dl>
          </div>
          <ol ref={listRef} className="max-h-[38vh] overflow-y-auto p-2 lg:max-h-none lg:min-h-0 lg:flex-1">
            {r.stops.map((code, i) => {
              const c = clientsByCode[code];
              return (
                <li key={code}>
                  <button
                    type="button"
                    onClick={() => dispatch(showClient({ route: r.code, client: code }))}
                    className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-surface-2 ${
                      focus === code ? "bg-surface-2" : ""
                    }`}
                  >
                    <span
                      className="grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-bg"
                      style={{ background: r.color }}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{c.name}</span>
                      <span className="block text-xs text-muted">{c.code}</span>
                    </span>
                    <span className="tabular text-xs text-muted">{fmt(c.kg)} kg</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>
    </div>
  );
}
