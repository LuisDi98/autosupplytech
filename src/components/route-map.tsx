"use client";

import "leaflet/dist/leaflet.css";
import { animate, stagger, type JSAnimation } from "animejs";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { clientsByCode, demo, fmt, routesByCode, straightLine, type RouteGeometry } from "@/lib/data";
import { reducedMotion } from "@/lib/motion";

type Props = {
  geo: Record<string, RouteGeometry>;
  route: string;
  focus: string | null;
  replay: number;
  onSelect: (code: string) => void;
};

const depotSvg =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8"/></svg>';
const truckSvg =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M2 6h12v10H2zM14 10h4l4 4v2h-8z"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/></svg>';

function lineFor(geo: Record<string, RouteGeometry>, code: string): [number, number][] {
  const g = geo[code];
  return g && g.line.length > 1 ? g.line : straightLine(code);
}

/** Posición a lo largo de la línea, con t entre 0 y 1, medida por distancia. */
function pointAlong(line: [number, number][], cum: number[], t: number): [number, number] {
  const total = cum[cum.length - 1];
  const target = t * total;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < target) i++;
  const span = cum[i] - cum[i - 1] || 1;
  const f = (target - cum[i - 1]) / span;
  const [a1, b1] = line[i - 1];
  const [a2, b2] = line[i];
  return [a1 + (a2 - a1) * f, b1 + (b2 - b1) * f];
}

export function RouteMap({ geo, route, focus, replay, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const ghosts = useRef<L.LayerGroup | null>(null);
  const stopMarkers = useRef<Record<string, L.Marker>>({});
  const anims = useRef<JSAnimation[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Mapa: se crea una vez.
  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { zoomControl: false, preferCanvas: false, attributionControl: true });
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
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Líneas tenues de las otras rutas, para dar contexto.
  useEffect(() => {
    const g = ghosts.current;
    if (!g) return;
    g.clearLayers();
    demo.routes.forEach((r) => {
      if (r.code === route) return;
      L.polyline(lineFor(geo, r.code), { color: r.color, weight: 3, opacity: 0.22 })
        .on("click", () => onSelectRef.current(r.code))
        .bindTooltip(`${r.code} · ${r.name}`, { className: "ast-tip", sticky: true })
        .addTo(g);
    });
  }, [geo, route]);

  // Ruta elegida: se dibuja la línea, caen las paradas y sale el camión.
  useEffect(() => {
    const m = map.current;
    const lg = layer.current;
    if (!m || !lg) return;
    anims.current.forEach((a) => a.pause());
    anims.current = [];
    lg.clearLayers();
    stopMarkers.current = {};

    const r = routesByCode[route];
    const line = lineFor(geo, route);
    const still = reducedMotion();

    const poly = L.polyline(line, { color: r.color, weight: 5, opacity: 0.95, lineJoin: "round" }).addTo(lg);
    m.flyToBounds(poly.getBounds(), { padding: [60, 60], duration: still ? 0 : 0.9, paddingTopLeft: window.innerWidth >= 1024 ? [400, 60] : [40, 40] });

    const markers: HTMLElement[] = [];
    r.stops.forEach((code, i) => {
      const c = clientsByCode[code];
      const mk = L.marker([c.lat, c.lng], {
        icon: L.divIcon({
          className: "",
          html: `<div class="ast-stop" style="background:${r.color}">${i + 1}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
        riseOnHover: true,
      })
        .bindTooltip(`<strong>${c.name}</strong><br/>Parada ${i + 1} · ${fmt(c.kg)} kg`, {
          className: "ast-tip",
          direction: "top",
          offset: [0, -12],
        })
        .addTo(lg);
      stopMarkers.current[code] = mk;
      const el = mk.getElement()?.firstElementChild as HTMLElement | null;
      if (el) markers.push(el);
    });

    if (still) return;

    const path = poly.getElement() as SVGPathElement | undefined;
    if (path && typeof path.getTotalLength === "function") {
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;
      anims.current.push(
        animate(path, {
          strokeDashoffset: [len, 0],
          duration: 1800,
          delay: 700,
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
        animate(markers, {
          opacity: [0, 1],
          scale: [0.3, 1],
          y: [-14, 0],
          duration: 520,
          ease: "outBack(1.7)",
          delay: stagger(70, { start: 900 }),
        }),
      );
    }
  }, [geo, route]);

  // Camión: recorre la ruta y para un momento en cada parada.
  useEffect(() => {
    const lg = layer.current;
    if (!lg || reducedMotion()) return;
    const line = lineFor(geo, route);
    const cum = [0];
    for (let i = 1; i < line.length; i++) {
      const dx = line[i][0] - line[i - 1][0];
      const dy = line[i][1] - line[i - 1][1];
      cum.push(cum[i - 1] + Math.hypot(dx, dy));
    }
    const truck = L.marker(line[0], {
      icon: L.divIcon({ className: "", html: `<div class="ast-truck">${truckSvg}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }),
      interactive: false,
      zIndexOffset: 2000,
    }).addTo(lg);
    const progress = { t: 0 };
    const anim = animate(progress, {
      t: [0, 1],
      duration: Math.min(14000, 4000 + line.length * 18),
      delay: replay ? 0 : 2600,
      ease: "inOutSine",
      onUpdate: () => truck.setLatLng(pointAlong(line, cum, progress.t)),
      onComplete: () => {
        const el = truck.getElement();
        if (el) animate(el, { opacity: [1, 0], duration: 600, ease: "out(2)", onComplete: () => truck.remove() });
      },
    });
    return () => {
      anim.pause();
      truck.remove();
    };
  }, [geo, route, replay]);

  // Cliente elegido desde la lista: se centra y se marca.
  useEffect(() => {
    const m = map.current;
    Object.values(stopMarkers.current).forEach((mk) => mk.getElement()?.firstElementChild?.classList.remove("is-focus"));
    if (!m || !focus) return;
    const mk = stopMarkers.current[focus];
    if (!mk) return;
    mk.getElement()?.firstElementChild?.classList.add("is-focus");
    m.flyTo(mk.getLatLng(), 15, { duration: reducedMotion() ? 0 : 0.8 });
    mk.openTooltip();
  }, [focus, route]);

  return <div ref={box} className="size-full" role="region" aria-label="Mapa de la ruta" />;
}
