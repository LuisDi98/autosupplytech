// Genera los datos sintéticos de la demo. Semilla fija: siempre salen los mismos datos.
// Nada de lo que hay aquí viene de datos reales: nombres, códigos, lotes y pedidos son inventados.
// Uso: node scripts/generate-data.mjs
import { writeFileSync } from "node:fs";

let seed = 20240114;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => min + rand() * (max - min);
const int = (min, max) => Math.floor(between(min, max + 1));

const depot = { name: "Centro de distribución AutoSupplyTech", place: "Cartago", lat: 9.8615, lng: -83.9372 };

const zones = [
  { code: "R01", name: "San José Centro", color: "#338ced", centers: [[9.9327, -84.0796], [9.9365, -84.0570], [9.9273, -84.0915]] },
  { code: "R02", name: "Heredia", color: "#e76624", centers: [[9.9989, -84.1168], [10.0021, -84.1442], [9.9893, -84.0982]] },
  { code: "R03", name: "Alajuela", color: "#00a888", centers: [[10.0163, -84.2141], [10.0035, -84.1876], [10.0221, -84.2327]] },
  { code: "R04", name: "Escazú y Santa Ana", color: "#9887ef", centers: [[9.9186, -84.1396], [9.9325, -84.1822], [9.9420, -84.1580]] },
  { code: "R05", name: "Curridabat y Tres Ríos", color: "#e24d8b", centers: [[9.9142, -84.0357], [9.9076, -83.9869], [9.9259, -84.0156]] },
  { code: "R06", name: "Cartago", color: "#0aac23", centers: [[9.8644, -83.9194], [9.8840, -83.9445], [9.8492, -83.9077]] },
];

const kinds = ["Panadería", "Repostería", "Cafetería", "Supermercado", "Pastelería", "Hotel"];
const first = ["La Espiga", "El Trigal", "Doña Marta", "San Rafael", "La Esquina", "Pan del Valle", "El Horno", "Las Flores", "Don Beto", "La Molienda", "El Rosal", "Granos de Oro", "La Colina", "El Mirador", "Santa Lucía", "Los Laureles", "La Ceiba", "El Roble", "Buen Día", "Dulce Hogar", "La Canasta", "El Molino", "Masa Madre", "Tres Hermanos", "Las Palmas", "La Fuente", "Monte Claro", "El Jardín", "Brisa Sur", "Aurora"];

const products = [
  ["Harina de trigo panadera", "SAC", 25], ["Harina integral", "SAC", 25], ["Azúcar refinada", "SAC", 50],
  ["Levadura fresca", "CAJ", 10], ["Levadura seca instantánea", "CAJ", 6], ["Mejorador de masa", "CUB", 10],
  ["Margarina para hojaldre", "CAJ", 15], ["Manteca vegetal", "CUB", 20], ["Chocolate cobertura oscuro", "CAJ", 10],
  ["Chocolate cobertura blanco", "CAJ", 10], ["Relleno de crema pastelera", "CUB", 6], ["Relleno de frutos rojos", "CUB", 6],
  ["Mezcla para queque de vainilla", "SAC", 10], ["Mezcla para brownie", "SAC", 10], ["Glaseado neutro", "CUB", 5],
  ["Fondant blanco", "CAJ", 7], ["Polvo de hornear", "CAJ", 5], ["Esencia de vainilla", "CAJ", 4],
  ["Semillas de ajonjolí", "SAC", 10], ["Avena en hojuelas", "SAC", 20], ["Pasas", "CAJ", 10],
  ["Nueces picadas", "CAJ", 5], ["Mermelada de piña", "CUB", 8], ["Dulce de leche", "CUB", 8],
  ["Mezcla para pan de maíz", "SAC", 20], ["Masa de croissant congelada", "CAJ", 12], ["Huevo líquido pasteurizado", "CAJ", 10],
  ["Leche en polvo", "SAC", 25], ["Sal fina", "SAC", 25], ["Canela molida", "CAJ", 3],
].map(([name, unit, kg], i) => ({ code: `AS-${String(1001 + i)}`, name, unit, kg }));

const usedNames = new Set();
function clientName() {
  for (;;) {
    const n = `${pick(kinds)} ${pick(first)}`;
    if (!usedNames.has(n)) { usedNames.add(n); return n; }
  }
}

function orderStops(stops) {
  // Vecino más cercano desde el centro de distribución, para que el recorrido tenga sentido.
  const left = [...stops];
  const ordered = [];
  let cur = depot;
  while (left.length) {
    let best = 0, bestD = Infinity;
    left.forEach((s, i) => {
      const d = (s.lat - cur.lat) ** 2 + (s.lng - cur.lng) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    cur = left.splice(best, 1)[0];
    ordered.push(cur);
  }
  return ordered;
}

let clientSeq = 4100;
const routes = [];
const clients = [];
const lines = [];
let lineSeq = 1;

zones.forEach((z, zi) => {
  const count = int(11, 15);
  const stops = [];
  for (let i = 0; i < count; i++) {
    const [clat, clng] = z.centers[i % z.centers.length];
    stops.push({
      code: `C-${clientSeq++}`,
      name: clientName(),
      lat: +(clat + between(-0.009, 0.009)).toFixed(5),
      lng: +(clng + between(-0.009, 0.009)).toFixed(5),
    });
  }
  const ordered = orderStops(stops);
  const transport = `T-${String(7201 + zi)}`;
  ordered.forEach((s, idx) => {
    const kind = s.name.split(" ")[0];
    const orderLines = int(2, 5);
    const chosen = new Set();
    let kg = 0;
    for (let k = 0; k < orderLines; k++) {
      let p;
      do { p = pick(products); } while (chosen.has(p.code));
      chosen.add(p.code);
      const qty = int(1, kind === "Supermercado" || kind === "Hotel" ? 12 : 6);
      const gross = +(qty * p.kg * 1.04).toFixed(1);
      const net = +(qty * p.kg).toFixed(1);
      kg += gross;
      lines.push({
        id: lineSeq++,
        route: z.code,
        transport,
        client: s.code,
        product: p.code,
        name: p.name,
        lot: `L${2401 + int(0, 40)}-${String.fromCharCode(65 + int(0, 5))}`,
        qty,
        unit: p.unit,
        grossKg: gross,
        netKg: net,
      });
    }
    clients.push({ code: s.code, name: s.name, kind, route: z.code, stop: idx + 1, lat: s.lat, lng: s.lng, kg: +kg.toFixed(1) });
  });
  routes.push({ code: z.code, name: z.name, color: z.color, transport, stops: ordered.map((s) => s.code) });
});

const data = { generatedWith: "scripts/generate-data.mjs", dispatchDate: "2025-01-14", depot, routes, clients, products, lines };
writeFileSync(new URL("../src/data/demo.json", import.meta.url), JSON.stringify(data, null, 1));
console.log(`rutas ${routes.length}, clientes ${clients.length}, líneas ${lines.length}`);
