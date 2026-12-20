// Calcula una sola vez la línea de cada ruta sobre calles reales (OSRM) y la guarda en public/routes.json.
// Corre antes de cada build. Si el servicio no responde, guarda líneas rectas entre paradas para que la demo nunca se rompa.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const data = JSON.parse(readFileSync(new URL("../src/data/demo.json", import.meta.url), "utf8"));
const byCode = Object.fromEntries(data.clients.map((c) => [c.code, c]));
const out = {};

for (const route of data.routes) {
  const pts = [data.depot, ...route.stops.map((c) => byCode[c]), data.depot];
  const coords = pts.map((p) => `${p.lng},${p.lat}`).join(";");
  let entry = { source: "straight", km: null, minutes: null, line: pts.map((p) => [p.lat, p.lng]) };
  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=simplified&geometries=geojson`, {
      headers: { "User-Agent": "autosupplytech-demo-build" },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      const json = await res.json();
      const r = json.routes?.[0];
      if (r?.geometry?.coordinates?.length) {
        entry = {
          source: "osrm",
          km: Math.round(r.distance / 100) / 10,
          minutes: Math.round(r.duration / 60),
          line: r.geometry.coordinates.map(([lng, lat]) => [+lat.toFixed(5), +lng.toFixed(5)]),
        };
      }
    }
  } catch (e) {
    console.warn(`Ruta ${route.code}: sin servicio de rutas, uso líneas rectas (${e?.message ?? e})`);
  }
  out[route.code] = entry;
  console.log(`Ruta ${route.code}: ${entry.source}, ${entry.line.length} puntos`);
  await new Promise((r) => setTimeout(r, 1200));
}

mkdirSync(new URL("../public", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/routes.json", import.meta.url), JSON.stringify(out));
