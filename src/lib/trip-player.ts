/**
 * Reloj del recorrido de una ruta.
 *
 * El camión avanza por tramos entre paradas, frena en cada una y sigue.
 * Todo sale de una sola línea de tiempo en milisegundos, así se puede pausar,
 * cambiar la velocidad y adelantar o devolver con la barra.
 */

export type LatLng = [number, number];

export type TripStop = { code: string; name: string; kg: number; lat: number; lng: number };

export type TripFrame = {
  /** Milisegundos de la línea de tiempo. */
  time: number;
  /** Duración total a 1x. */
  total: number;
  pos: LatLng;
  /** Rumbo en grados: 0 norte, 90 este. */
  heading: number;
  /** Distancia recorrida, de 0 a 1. */
  progress: number;
  /** Índice en la línea del último punto ya pasado. */
  lineIndex: number;
  /** Parada donde está detenido, o -1 si va en camino. */
  atStop: number;
  /** Cuántas paradas ya recibieron su pedido. */
  delivered: number;
  deliveredKg: number;
  /** Minutos simulados desde la salida. */
  minutes: number;
  playing: boolean;
  speed: number;
  done: boolean;
};

type Segment =
  | { kind: "drive"; from: number; to: number; start: number; end: number }
  | { kind: "stop"; stop: number; start: number; end: number };

const DRIVE_MS = 11000;
const STOP_MS = 550;
const SERVICE_MIN = 10;

function metersBetween(a: LatLng, b: LatLng) {
  const k = Math.PI / 180;
  const x = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * k);
  const y = b[0] - a[0];
  return Math.hypot(x, y) * 111_320;
}

function bearing(a: LatLng, b: LatLng) {
  const k = Math.PI / 180;
  const x = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * k);
  const y = b[0] - a[0];
  return ((Math.atan2(x, y) / k) + 360) % 360;
}

const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

export class TripPlayer {
  readonly line: LatLng[];
  readonly stops: TripStop[];
  readonly cum: number[];
  readonly stopAt: number[];
  readonly total: number;
  private segments: Segment[] = [];
  private stopStart: number[] = [];
  private driveMinutes: number;
  private time = 0;
  private speed = 1;
  private playing = false;
  private raf = 0;
  private last = 0;
  private still: boolean;
  private listeners = new Set<(f: TripFrame) => void>();
  private frame: TripFrame;

  constructor(line: LatLng[], stops: TripStop[], driveMinutes: number, still = false) {
    this.line = line;
    this.stops = stops;
    this.still = still;
    this.driveMinutes = driveMinutes > 0 ? driveMinutes : 90;

    this.cum = [0];
    for (let i = 1; i < line.length; i++) this.cum.push(this.cum[i - 1] + metersBetween(line[i - 1], line[i]));
    const length = this.cum[this.cum.length - 1] || 1;

    // Distancia de cada parada sobre la línea, siempre hacia adelante.
    this.stopAt = [];
    let from = 0;
    for (const s of stops) {
      let best = from;
      let bestD = Infinity;
      for (let i = from; i < line.length; i++) {
        const d = metersBetween(line[i], [s.lat, s.lng]);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      this.stopAt.push(this.cum[best]);
      from = best;
    }

    let t = 0;
    let at = 0;
    const marks = [...this.stopAt, length];
    marks.forEach((d, i) => {
      const dur = Math.max(350, (DRIVE_MS * (d - at)) / length);
      this.segments.push({ kind: "drive", from: at, to: d, start: t, end: t + dur });
      t += dur;
      at = d;
      if (i < this.stopAt.length) {
        this.segments.push({ kind: "stop", stop: i, start: t, end: t + STOP_MS });
        this.stopStart.push(t);
        t += STOP_MS;
      }
    });
    this.total = t;
    this.frame = this.compute(0);
  }

  /** Punto y rumbo a una distancia dada. */
  private pointAt(d: number): { pos: LatLng; heading: number; index: number } {
    const { cum, line } = this;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const span = cum[i] - cum[i - 1] || 1;
    const f = Math.min(1, Math.max(0, (d - cum[i - 1]) / span));
    const a = line[i - 1];
    const b = line[i];
    return { pos: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], heading: bearing(a, b), index: i - 1 };
  }

  private compute(time: number): TripFrame {
    const length = this.cum[this.cum.length - 1] || 1;
    let seg = this.segments[this.segments.length - 1];
    for (const s of this.segments) {
      if (time < s.end) {
        seg = s;
        break;
      }
    }
    let d: number;
    let atStop = -1;
    if (seg.kind === "stop") {
      d = this.stopAt[seg.stop];
      atStop = seg.stop;
    } else {
      const f = seg.end > seg.start ? Math.min(1, Math.max(0, (time - seg.start) / (seg.end - seg.start))) : 1;
      d = seg.from + (seg.to - seg.from) * easeInOut(f);
      // Con movimiento reducido el camión salta de parada en parada.
      if (this.still) d = f >= 1 ? seg.to : seg.from;
    }
    let delivered = 0;
    let deliveredKg = 0;
    this.stopStart.forEach((start, i) => {
      if (time >= start + STOP_MS / 2) {
        delivered++;
        deliveredKg += this.stops[i].kg;
      }
    });
    const p = this.pointAt(d);
    // Rumbo mirando un poco adelante, para que no tiemble en curvas cortas.
    const ahead = this.pointAt(Math.min(length, d + 40));
    const heading = d + 40 <= length ? bearing(p.pos, ahead.pos) : p.heading;
    return {
      time,
      total: this.total,
      pos: p.pos,
      heading: Number.isFinite(heading) ? heading : p.heading,
      progress: d / length,
      lineIndex: p.index,
      atStop,
      delivered,
      deliveredKg,
      minutes: (this.driveMinutes * d) / length + delivered * SERVICE_MIN,
      playing: this.playing,
      speed: this.speed,
      done: time >= this.total,
    };
  }

  private emit() {
    this.frame = this.compute(this.time);
    this.listeners.forEach((l) => l(this.frame));
  }

  private tick = (now: number) => {
    const dt = Math.min(64, now - this.last);
    this.last = now;
    this.time = Math.min(this.total, this.time + dt * this.speed);
    if (this.time >= this.total) this.playing = false;
    this.emit();
    if (this.playing) this.raf = requestAnimationFrame(this.tick);
  };

  get snapshot() {
    return this.frame;
  }

  subscribe(fn: (f: TripFrame) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  play() {
    if (this.playing) return;
    if (this.time >= this.total) this.time = 0;
    this.playing = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
    this.emit();
  }

  pause() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.emit();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  restart() {
    this.time = 0;
    this.play();
    this.emit();
  }

  seek(time: number) {
    this.time = Math.min(this.total, Math.max(0, time));
    this.emit();
  }

  setSpeed(speed: number) {
    this.speed = speed;
    this.emit();
  }

  /** Momento en que el camión llega a una parada. */
  stopTime(i: number) {
    return this.stopStart[i] ?? 0;
  }

  destroy() {
    this.pause();
    this.listeners.clear();
  }
}

/** Hora simulada: la ruta sale a las 6:00 a. m. */
export function clockLabel(minutes: number) {
  const total = 6 * 60 + Math.round(minutes);
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const suffix = h24 < 12 ? "a. m." : "p. m.";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${suffix}`;
}
