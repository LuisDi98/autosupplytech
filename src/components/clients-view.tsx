"use client";

import { animate, stagger } from "animejs";
import { useEffect, useMemo, useRef, useState } from "react";
import { demo, fmt, routesByCode } from "@/lib/data";
import { EASE, reducedMotion } from "@/lib/motion";
import { showClient } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { SearchIcon } from "./icons";

function normalize(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function ClientsView() {
  const dispatch = useAppDispatch();
  const [q, setQ] = useState("");
  const [route, setRoute] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const nq = normalize(q.trim());
    return demo.clients
      .filter((c) => (route ? c.route === route : true))
      .filter((c) => (nq ? normalize(`${c.name} ${c.code} ${c.kind}`).includes(nq) : true))
      .sort((a, b) => a.route.localeCompare(b.route) || a.stop - b.stop);
  }, [q, route]);

  useEffect(() => {
    if (!bodyRef.current || reducedMotion()) return;
    animate(bodyRef.current.querySelectorAll("[data-row]"), {
      opacity: [0, 1],
      y: [8, 0],
      duration: 420,
      ease: EASE,
      delay: stagger(18, { start: 40 }),
    });
  }, [route]);

  return (
    <div className="flex-1 px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <label className="relative block md:w-80">
          <span className="sr-only">Buscar cliente</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre, código o tipo"
            className="w-full rounded-lg border border-field bg-surface py-2.5 pr-3 pl-9 text-sm placeholder:text-muted focus:border-accent focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por ruta">
          <button
            type="button"
            onClick={() => setRoute(null)}
            aria-pressed={route === null}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
              route === null ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-fg"
            }`}
          >
            Todas
          </button>
          {demo.routes.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => setRoute(r.code)}
              aria-pressed={route === r.code}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                route === r.code ? "border-fg bg-surface-2 text-fg" : "border-line text-muted hover:text-fg"
              }`}
            >
              <span className="size-2 rounded-full" style={{ background: r.color }} />
              {r.code}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-muted" aria-live="polite">
        {rows.length === 1 ? "1 cliente" : `${rows.length} clientes`}
      </p>

      <div ref={bodyRef} className="mt-3 overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="hidden grid-cols-[60px_1.6fr_1fr_1.2fr_100px] gap-3 border-b border-line px-4 py-3 text-xs font-semibold text-muted md:grid">
          <span>Parada</span>
          <span>Cliente</span>
          <span>Tipo</span>
          <span>Ruta</span>
          <span className="text-right">Carga</span>
        </div>
        {rows.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted">Ningún cliente coincide con la búsqueda.</p>}
        <ul>
          {rows.map((c) => {
            const r = routesByCode[c.route];
            return (
              <li key={c.code} data-row className="border-b border-line/60 last:border-0">
                <button
                  type="button"
                  onClick={() => dispatch(showClient({ route: c.route, client: c.code }))}
                  className="grid w-full grid-cols-[36px_1fr_auto] items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-surface-2 md:grid-cols-[60px_1.6fr_1fr_1.2fr_100px]"
                >
                  <span
                    className="grid size-7 place-items-center rounded-full text-[11px] font-bold text-bg"
                    style={{ background: r.color }}
                  >
                    {c.stop}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <span className="block font-mono text-xs text-muted">{c.code}</span>
                  </span>
                  <span className="hidden text-muted md:block">{c.kind}</span>
                  <span className="hidden truncate text-muted md:block">
                    {r.code} · {r.name}
                  </span>
                  <span className="tabular text-right font-semibold">{fmt(c.kg)} kg</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-3 text-xs text-muted">Tocá un cliente para verlo en el mapa de su ruta.</p>
    </div>
  );
}
