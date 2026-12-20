"use client";

import "leaflet/dist/leaflet.css";
import { animate, stagger, type JSAnimation } from "animejs";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { clientsByCode, demo, fmt, routesByCode, straightLine, type RouteGeometry } from "@/lib/data";
import { reducedMotion } from "@/lib/motion";
import type { TripFrame, TripPlayer } from "@/lib/trip-player";

type Props = {
  geo: Record<string, RouteGeometry>;
  route: string;
  focus: string | null;
  player: TripPlayer | null;
  follow: boolean;
  overview: boolean;
  onSelect: (code: string) => void;
};

const GHOST = "#5b6b78";

const depotSvg =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8"/></svg>';
const truckSvg =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M2 6h12v10H2zM14 10h4l4 4v2h-8z"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/></svg>';
const checkSvg =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';

export function lineFor(geo: Record<string, RouteGeometry>, code: string): [number, number][] {
  const g = geo[code];
  return g && g.line.length > 1 ? g.line : straightLine(code);
}

/** Posición a una fracción t (0 a 1) de la línea, medida por distancia. */
function pointAlong(line: [number, number][], cum: number[], t: number): [number, number] {
  const target = t * cum[cum.length - 1];
  let i = 1;
  while (i < cum.length - 1 && cum[i] < target) i++;
  const span = cum[i] - cum[i - 1] || 1;
  const f = (target - cum[i - 1]) / span;
  const [a1, b1] = line[i - 1];
  const [a2, b2] = line[i];
  return [a1 + (a2 - a1) * f, b1 + (b2 - b1) * f];
}

function cumulative(line: [number, number][]) {
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return cum;
}

/** Gira por el camino más corto, sin saltos de 359° a 0°. */
function smoothAngle(current: number, target: number, k: number) {
  const diff = ((target - current + 540) % 360) - 180;
  return current + diff * k;
}

export function RouteMap({ geo, route, focus, player, follow, overview, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const ghosts = useRef<L.LayerGroup | null>(null);
  const fleet = useRef<L.LayerGroup | null>(null);
  const stopMarkers = useRef<L.Marker[]>([]);
  const anims = useRef<JSAnimation[]>([]);
  const followRef = useRef(follow);
  followRef.current = follow;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Mapa: se crea una vez.
  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { zoomControl: false, attributionControl: true, zoomSnap: 0.5 });
    L.control.zoom({ position: "bottomright" }).addTo(m);
    // Teselas estándar de OpenStreetMap; el tono oscuro se logra con un filtro CSS sobre esta capa.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
      className: "ast-tiles",
    }).addTo(m);
    m.setView([demo.depot.lat, demo.depot.lng], 11);

    L.marker([demo.depot.lat, demo.depot.lng], {
      icon: L.divIcon({ className: "", html: `<div class="ast-depot">${depotSvg}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] }),
      zIndexOffset: 1000,
      keyboard: false,
    })
      .bindTooltip(`<strong>${demo.depot.name}</strong><br/>${demo.depot.place}`, { className: "ast-tip", direction: "top", offset: [0, -16] })
      .addTo(m);

    ghosts.current = L.layerGroup().addTo(m);
    layer.current = L.layerGroup().addTo(m);
    fleet.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Las otras rutas: grises y tenues; en la vista general, todas en su color.
  useEffect(() => {
    const g = ghosts.current;
    if (!g) return;
    g.clearLayers();
    demo.routes.forEach((r) => {
      if (!overview && r.code === route) return;
      const base = overview ? { color: r.color, weight: 3.5, opacity: 0.8 } : { color: GHOST, weight: 3, opacity: 0.55 };
      const pl = L.polyline(lineFor(geo, r.code), { ...base, lineJoin: "round" });
      pl.on("click", () => onSelectRef.current(r.code))
        .on("mouseover", () => pl.setStyle({ color: r.color, opacity: 0.9 }))
        .on("mouseout", () => pl.setStyle(base))
        .bindTooltip(`${r.code} · ${r.name}`, { className: "ast-tip", sticky: true })
        .addTo(g);
    });
  }, [geo, route, overview]);

  // Vista general: los 6 camiones salen juntos del centro de distribución.
  useEffect(() => {
    const m = map.current;
    const f = fleet.current;
    if (!m || !f) return;
    f.clearLayers();
    if (!overview) return;
    const all = L.latLngBounds(demo.routes.flatMap((r) => lineFor(geo, r.code)));
    m.flyToBounds(all, { padding: [40, 40], duration: reducedMotion() ? 0 : 0.9, paddingTopLeft: window.innerWidth >= 1024 ? [400, 40] : [30, 30] });
    if (reducedMotion()) return;

    const runs = demo.routes.map((r) => {
      const line = lineFor(geo, r.code);
      const mk = L.marker(line[0], {
        icon: L.divIcon({
          className: "",
          html: `<div class="ast-mini" style="--c:${r.color}">${r.code}</div>`,
          iconSize: [40, 22],
          iconAnchor: [20, 11],
        }),
        interactive: false,
        zIndexOffset: 2000,
      }).addTo(f);
      return { line, cum: cumulative(line), mk };
    });
    const progress = runs.map(() => ({ t: 0 }));
    const a = animate(progress, {
      t: [0, 1],
      duration: 12000,
      delay: stagger(300, { start: 900 }),
      ease: "inOutSine",
      loop: true,
      onUpdate: () => runs.forEach((x, i) => x.mk.setLatLng(pointAlong(x.line, x.cum, progress[i].t))),
    });
    return () => {
      a.pause();
      f.clearLayers();
    };
  }, [geo, overview]);

  // Ruta elegida: la línea se dibuja, caen las paradas y el camión espera en el centro.
  useEffect(() => {
    const m = map.current;
    const lg = layer.current;
    if (!m || !lg) return;
    anims.current.forEach((a) => a.pause());
    anims.current = [];
    lg.clearLayers();
    stopMarkers.current = [];
    if (overview) return;

    const r = routesByCode[route];
    const line = lineFor(geo, route);
    const still = reducedMotion();

    const pending = L.polyline(line, { color: r.color, weight: 4, opacity: 0.35, lineJoin: "round", interactive: false }).addTo(lg);
    const trail = L.polyline([], { color: r.color, weight: 14, opacity: 0.28, lineCap: "round", className: "ast-trail", interactive: false }).addTo(lg);
    const done = L.polyline([], { color: r.color, weight: 5, opacity: 1, lineJoin: "round", interactive: false }).addTo(lg);
    m.flyToBounds(pending.getBounds(), { padding: [60, 60], duration: still ? 0 : 0.9, paddingTopLeft: window.innerWidth >= 1024 ? [400, 60] : [40, 40] });

    const markers: HTMLElement[] = [];
    r.stops.forEach((code, i) => {
      const c = clientsByCode[code];
      const mk = L.marker([c.lat, c.lng], {
        icon: L.divIcon({
          className: "",
          html: `<div class="ast-stop" style="--c:${r.color}"><span class="n">${i + 1}</span><span class="ok">${checkSvg}</span></div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
        riseOnHover: true,
      })
        .bindTooltip(`<strong>${c.name}</strong><br/>Parada ${i + 1} · ${fmt(c.kg)} kg`, { className: "ast-tip", direction: "top", offset: [0, -14] })
        .addTo(lg);
      stopMarkers.current.push(mk);
      const el = mk.getElement()?.firstElementChild as HTMLElement | null;
      if (el) markers.push(el);
    });

    const truck = L.marker(line[0], {
      icon: L.divIcon({
        className: "",
        html: `<div class="ast-truck" style="--c:${r.color}"><div class="ast-heading"></div><div class="ast-truck-body">${truckSvg}</div></div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      }),
      interactive: false,
      zIndexOffset: 2000,
    }).addTo(lg);

    if (!still) {
      const path = pending.getElement() as SVGPathElement | undefined;
      if (path && typeof path.getTotalLength === "function") {
        const len = path.getTotalLength();
        path.style.strokeDasharray = `${len}`;
        path.style.strokeDashoffset = `${len}`;
        anims.current.push(
          animate(path, {
            strokeDashoffset: [len, 0],
            duration: 1600,
            delay: 600,
            ease: "inOut(3)",
            onComplete: () => {
              path.style.strokeDasharray = "";
              path.style.strokeDashoffset = "";
            },
          }),
        );
      }
      if (markers.length) {
        anims.current.push(
          animate(markers, { opacity: [0, 1], scale: [0.3, 1], y: [-14, 0], duration: 520, ease: "outBack(1.7)", delay: stagger(60, { start: 800 }) }),
        );
      }
    }

    if (!player) return;

    // Cada cuadro del recorrido mueve el camión; la línea recorrida se redibuja unas 30 veces por segundo.
    const heading = truck.getElement()?.querySelector<HTMLElement>(".ast-heading") ?? null;
    let angle = player.snapshot.heading;
    let lastDraw = 0;
    let lastPan = 0;
    let lastDelivered = -1;
    const trailLen = Math.max(3, Math.round(line.length * 0.02));

    const onFrame = (f: TripFrame) => {
      truck.setLatLng(f.pos);
      angle = smoothAngle(angle, f.heading, still || !f.playing ? 1 : 0.18);
      if (heading) heading.style.transform = `rotate(${angle}deg)`;

      const now = performance.now();
      if (now - lastDraw > 33 || !f.playing) {
        lastDraw = now;
        const traveled = line.slice(0, f.lineIndex + 1).concat([f.pos]);
        done.setLatLngs(traveled);
        trail.setLatLngs(f.playing && f.progress > 0 && f.progress < 1 ? traveled.slice(-trailLen) : []);
      }

      if (followRef.current && f.playing && now - lastPan > 600) {
        lastPan = now;
        m.panTo(f.pos, { animate: true, duration: 0.6, easeLinearity: 0.5 });
      }

      // Paradas entregadas: el número pasa a check y la parada late una vez.
      if (f.delivered !== lastDelivered) {
        stopMarkers.current.forEach((mk, i) => mk.getElement()?.firstElementChild?.classList.toggle("is-done", i < f.delivered));
        if (lastDelivered >= 0 && f.delivered > lastDelivered && f.playing) {
          const mk = stopMarkers.current[f.delivered - 1];
          const el = mk?.getElement()?.firstElementChild as HTMLElement | null;
          const c = clientsByCode[r.stops[f.delivered - 1]];
          if (el && !still) animate(el, { scale: [1, 1.45, 1], duration: 650, ease: "out(3)" });
          if (mk && c) {
            const tip = L.tooltip({ permanent: true, direction: "top", offset: [0, -16], className: "ast-tip ast-done-tip" })
              .setLatLng(mk.getLatLng())
              .setContent(`Entregado · ${fmt(c.kg)} kg`)
              .addTo(m);
            const tipEl = tip.getElement();
            if (tipEl && !still) {
              animate(tipEl, { opacity: [0, 1], duration: 260, ease: "out(3)" });
              animate(tipEl, { opacity: [1, 0], duration: 400, delay: 1100, ease: "in(2)", onComplete: () => tip.remove() });
            } else {
              setTimeout(() => tip.remove(), 1400);
            }
          }
        }
        lastDelivered = f.delivered;
      }
    };
    onFrame(player.snapshot);
    const off = player.subscribe(onFrame);
    return () => {
      off();
    };
  }, [geo, route, overview, player]);

  // Al activar "Seguir camión" se acerca a nivel de barrio.
  useEffect(() => {
    const m = map.current;
    if (!m || !follow || !player || overview) return;
    m.flyTo(player.snapshot.pos, Math.max(m.getZoom(), 14), { duration: reducedMotion() ? 0 : 0.8 });
  }, [follow, player, overview]);

  // Cliente elegido desde la lista: se centra y se marca.
  useEffect(() => {
    const m = map.current;
    stopMarkers.current.forEach((mk) => mk.getElement()?.firstElementChild?.classList.remove("is-focus"));
    if (!m || !focus || overview) return;
    const i = routesByCode[route].stops.indexOf(focus);
    const mk = stopMarkers.current[i];
    if (!mk) return;
    mk.getElement()?.firstElementChild?.classList.add("is-focus");
    m.flyTo(mk.getLatLng(), 15, { duration: reducedMotion() ? 0 : 0.8 });
    mk.openTooltip();
  }, [focus, route, overview]);

  return <div ref={box} className="size-full" role="region" aria-label="Mapa de la ruta" />;
}
