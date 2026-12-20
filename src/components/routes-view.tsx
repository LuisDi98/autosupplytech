"use client";

import { animate, stagger } from "animejs";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { clientsByCode, demo, fmt, routeStats, straightLine, type RouteGeometry } from "@/lib/data";
import { EASE, reducedMotion } from "@/lib/motion";
import { TripPlayer, clockLabel, type TripFrame } from "@/lib/trip-player";
import { selectRoute, showClient } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CheckIcon, CrosshairIcon, LayersIcon, PauseIcon, PlayIcon, RestartIcon } from "./icons";

const RouteMap = dynamic(() => import("./route-map").then((m) => m.RouteMap), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-surface" aria-label="Cargando mapa" />,
});

const SPEEDS = [1, 2, 4];

/** Estado del recorrido para el panel: se actualiza solo cuando cambia algo que se ve. */
function useTrip(player: TripPlayer | null) {
  const [frame, setFrame] = useState<TripFrame | null>(player?.snapshot ?? null);
  useEffect(() => {
    if (!player) {
      setFrame(null);
      return;
    }
    setFrame(player.snapshot);
    let last = 0;
    let prev = player.snapshot;
    return player.subscribe((f) => {
      const now = performance.now();
      const discrete =
        f.delivered !== prev.delivered || f.atStop !== prev.atStop || f.playing !== prev.playing || f.speed !== prev.speed || f.done !== prev.done;
      if (discrete || now - last > 120) {
        last = now;
        prev = f;
        setFrame(f);
      }
    });
  }, [player]);
  return frame;
}

/** Número que sube desde su valor anterior, no desde cero. */
function Ticker({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(value);
  useEffect(() => {
    const el = ref.current;
    const start = from.current;
    from.current = value;
    if (!el || start === value || reducedMotion()) {
      if (el) el.textContent = `${fmt(Math.round(value))}${suffix}`;
      return;
    }
    const c = { v: start };
    const a = animate(c, {
      v: [start, value],
      duration: 500,
      ease: EASE,
      onUpdate: () => {
        el.textContent = `${fmt(Math.round(c.v))}${suffix}`;
      },
    });
    return () => {
      a.pause();
    };
  }, [value, suffix]);
  return (
    <span ref={ref} className="tabular">
      {fmt(Math.round(value))}
      {suffix}
    </span>
  );
}

export function RoutesView() {
  const route = useAppSelector((s) => s.ui.route);
  const focus = useAppSelector((s) => s.ui.focusClient);
  const dispatch = useAppDispatch();
  const [geo, setGeo] = useState<Record<string, RouteGeometry> | null>(null);
  const [follow, setFollow] = useState(false);
  const [overview, setOverview] = useState(false);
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

  const r = demo.routes.find((x) => x.code === route) ?? demo.routes[0];
  const stats = routeStats[r.code];
  const g = geo?.[r.code];

  // Un reloj de recorrido por ruta; arranca solo cuando termina de dibujarse la línea.
  const player = useMemo(() => {
    if (!geo) return null;
    const gg = geo[r.code];
    const line = gg && gg.line.length > 1 ? gg.line : straightLine(r.code);
    const stops = r.stops.map((code) => {
      const c = clientsByCode[code];
      return { code, name: c.name, kg: c.kg, lat: c.lat, lng: c.lng };
    });
    return new TripPlayer(line, stops, gg?.minutes ?? 0, reducedMotion());
  }, [geo, r]);

  useEffect(() => {
    if (!player || overview) return;
    const id = window.setTimeout(() => player.play(), reducedMotion() ? 300 : 2400);
    return () => {
      window.clearTimeout(id);
      player.pause();
    };
  }, [player, overview]);

  useEffect(() => {
    return () => player?.destroy();
  }, [player]);

  const trip = useTrip(player);

  useEffect(() => {
    if (!listRef.current || reducedMotion()) return;
    animate(listRef.current.querySelectorAll("li"), { opacity: [0, 1], x: [-12, 0], duration: 500, ease: EASE, delay: stagger(35) });
  }, [route, overview]);

  // La lista acompaña al camión: la parada en curso queda a la vista.
  const current = trip ? Math.min(trip.delivered, r.stops.length - 1) : 0;
  useEffect(() => {
    const list = listRef.current;
    if (!list || !trip?.playing) return;
    const item = list.children[current] as HTMLElement | undefined;
    if (!item) return;
    const top = item.offsetTop - list.offsetTop - list.clientHeight / 2 + item.clientHeight / 2;
    list.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
  }, [current, trip?.playing]);

  const pick = (code: string) => {
    setOverview(false);
    dispatch(selectRoute(code));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:relative lg:h-[calc(100dvh-65px)]">
      <div className="relative h-[52vh] min-h-[320px] lg:absolute lg:inset-0 lg:h-auto">
        {geo ? (
          <RouteMap geo={geo} route={r.code} focus={focus} player={player} follow={follow} overview={overview} onSelect={pick} />
        ) : (
          <div className="size-full animate-pulse bg-surface" aria-label="Cargando mapa" />
        )}
      </div>

      <aside className="relative z-[500] flex flex-col gap-3 p-4 sm:p-6 lg:absolute lg:top-4 lg:left-4 lg:max-h-[calc(100%-2rem)] lg:w-[360px] lg:p-0">
        <div className="rounded-2xl border border-line bg-surface/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between px-1 pb-2">
            <p className="text-xs font-semibold text-muted">Elegí una ruta</p>
            <button
              type="button"
              onClick={() => setOverview((v) => !v)}
              aria-pressed={overview}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                overview ? "border-accent bg-accent text-accent-ink" : "border-field text-fg hover:border-fg"
              }`}
            >
              <LayersIcon className="size-3.5" /> Ver todas
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {demo.routes.map((x) => (
              <button
                key={x.code}
                type="button"
                onClick={() => pick(x.code)}
                aria-pressed={!overview && x.code === r.code}
                className={`rounded-lg border px-2 py-2 text-left text-xs transition-colors ${
                  !overview && x.code === r.code ? "border-fg bg-surface-2" : "border-line hover:border-field"
                }`}
              >
                <span className="flex items-center gap-1.5 font-mono font-semibold">
                  <span className="size-2.5 rounded-full" style={{ background: x.color }} />
                  {x.code}
                </span>
                <span className="mt-0.5 block truncate text-muted">{x.name}</span>
              </button>
            ))}
          </div>
        </div>

        {overview ? (
          <div className="rounded-2xl border border-line bg-surface/95 p-4 text-sm shadow-2xl backdrop-blur-md">
            <h2 className="font-display text-lg font-bold">Las 6 rutas del día</h2>
            <p className="mt-1 text-muted">
              Todos los camiones salen del centro de distribución en Cartago. Cada uno lleva el código de su ruta. Tocá una ruta para seguirla parada por
              parada.
            </p>
          </div>
        ) : (
          <div className="flex min-h-0 flex-col rounded-2xl border border-line bg-surface/95 shadow-2xl backdrop-blur-md">
            <div className="border-b border-line p-4">
              <p className="font-mono text-xs text-muted">
                {r.code} · transporte {r.transport}
              </p>
              <h2 className="mt-1 font-display text-lg font-bold">{r.name}</h2>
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

            {player && trip && (
              <div className="border-b border-line p-4" aria-label="Recorrido">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => player.toggle()}
                    aria-label={trip.playing ? "Pausar recorrido" : "Reproducir recorrido"}
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink"
                  >
                    {trip.playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => player.restart()}
                    aria-label="Empezar de nuevo"
                    className="grid size-10 shrink-0 place-items-center rounded-full border border-field text-fg hover:border-fg"
                  >
                    <RestartIcon className="size-4" />
                  </button>
                  <div className="min-w-0 flex-1 px-1">
                    <p className="font-display text-xl leading-none font-bold tabular" aria-live="off">
                      {clockLabel(trip.minutes)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      {trip.done ? "Ruta completa" : trip.atStop >= 0 ? "Entregando" : trip.time === 0 ? "Listo para salir" : "En camino"}
                    </p>
                  </div>
                  <div className="flex rounded-lg border border-field p-0.5" role="group" aria-label="Velocidad">
                    {SPEEDS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => player.setSpeed(s)}
                        aria-pressed={trip.speed === s}
                        className={`rounded-md px-2 py-1 font-mono text-xs font-semibold ${trip.speed === s ? "bg-fg text-bg" : "text-muted hover:text-fg"}`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={Math.round(trip.total)}
                  step={50}
                  value={Math.round(trip.time)}
                  onChange={(e) => player.seek(Number(e.target.value))}
                  aria-label="Avance del recorrido"
                  aria-valuetext={`${trip.delivered} de ${r.stops.length} entregas`}
                  className="mt-3 w-full"
                  style={{ accentColor: r.color }}
                />

                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <p className="text-muted">
                    <span className="font-semibold text-fg tabular">
                      {trip.delivered} de {r.stops.length}
                    </span>{" "}
                    entregas ·{" "}
                    <span className="font-semibold text-fg">
                      <Ticker key={r.code} value={trip.deliveredKg} suffix=" kg" />
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setFollow((v) => !v)}
                    aria-pressed={follow}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold transition-colors ${
                      follow ? "border-fg bg-surface-2 text-fg" : "border-field text-muted hover:text-fg"
                    }`}
                  >
                    <CrosshairIcon className="size-3.5" /> Seguir camión
                  </button>
                </div>
              </div>
            )}

            <ol ref={listRef} className="relative max-h-[38vh] overflow-y-auto p-2 lg:max-h-none lg:min-h-0 lg:flex-1">
              {r.stops.map((code, i) => {
                const c = clientsByCode[code];
                const isDone = !!trip && i < trip.delivered;
                const isNow = !!trip && !trip.done && trip.time > 0 && i === trip.delivered;
                return (
                  <li key={code}>
                    <button
                      type="button"
                      onClick={() => {
                        if (player) player.seek(player.stopTime(i));
                        dispatch(showClient({ route: r.code, client: code }));
                      }}
                      aria-current={isNow ? "step" : undefined}
                      className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-surface-2 ${
                        focus === code || isNow ? "bg-surface-2" : ""
                      }`}
                    >
                      <span
                        className={`grid size-6 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold transition-colors ${
                          isDone ? "bg-surface" : "text-bg"
                        }`}
                        style={isDone ? { borderColor: r.color, color: r.color } : { background: r.color, borderColor: r.color }}
                      >
                        {isDone ? <CheckIcon className="size-3" /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate font-semibold ${isDone ? "text-muted" : ""}`}>{c.name}</span>
                        <span className="block text-xs text-muted">
                          {c.code}
                          {isNow && <span className="ml-2 font-semibold text-fg">{trip?.atStop === i ? "Entregando" : "Próxima parada"}</span>}
                        </span>
                      </span>
                      <span className="tabular text-xs text-muted">{fmt(c.kg)} kg</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </aside>
    </div>
  );
}
