import raw from "@/data/demo.json";

export type Route = { code: string; name: string; color: string; transport: string; stops: string[] };
export type Client = {
  code: string;
  name: string;
  kind: string;
  route: string;
  stop: number;
  lat: number;
  lng: number;
  kg: number;
};
export type Line = {
  id: number;
  route: string;
  transport: string;
  client: string;
  product: string;
  name: string;
  lot: string;
  qty: number;
  unit: string;
  grossKg: number;
  netKg: number;
};
export type Depot = { name: string; place: string; lat: number; lng: number };
export type RouteGeometry = { source: "osrm" | "straight"; km: number | null; minutes: number | null; line: [number, number][] };

type DemoData = {
  dispatchDate: string;
  depot: Depot;
  routes: Route[];
  clients: Client[];
  lines: Line[];
};

export const demo = raw as unknown as DemoData;

export const clientsByCode: Record<string, Client> = Object.fromEntries(demo.clients.map((c) => [c.code, c]));
export const routesByCode: Record<string, Route> = Object.fromEntries(demo.routes.map((r) => [r.code, r]));

export type RouteStats = { code: string; stops: number; lines: number; grossKg: number; units: number };

export const routeStats: Record<string, RouteStats> = Object.fromEntries(
  demo.routes.map((r) => {
    const ls = demo.lines.filter((l) => l.route === r.code);
    return [
      r.code,
      {
        code: r.code,
        stops: r.stops.length,
        lines: ls.length,
        grossKg: Math.round(ls.reduce((s, l) => s + l.grossKg, 0)),
        units: ls.reduce((s, l) => s + l.qty, 0),
      },
    ];
  }),
);

export const totals = {
  deliveries: demo.clients.length,
  routes: demo.routes.length,
  grossKg: Math.round(demo.lines.reduce((s, l) => s + l.grossKg, 0)),
  lines: demo.lines.length,
};

const numberFmt = new Intl.NumberFormat("es-CR");
export const fmt = (n: number) => numberFmt.format(n);

export const dispatchLabel = new Intl.DateTimeFormat("es-CR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
}).format(new Date(`${demo.dispatchDate}T12:00:00Z`));

/** Líneas de cada ruta ya calculadas al compilar. Si no llegan, se dibujan rectas entre paradas. */
export function straightLine(code: string): [number, number][] {
  const r = routesByCode[code];
  const pts: [number, number][] = [[demo.depot.lat, demo.depot.lng]];
  r.stops.forEach((s) => pts.push([clientsByCode[s].lat, clientsByCode[s].lng]));
  pts.push([demo.depot.lat, demo.depot.lng]);
  return pts;
}
