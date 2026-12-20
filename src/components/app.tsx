"use client";

import { animate, stagger } from "animejs";
import { useEffect, useRef, useState } from "react";
import { Provider } from "react-redux";
import { dispatchLabel } from "@/lib/data";
import { reducedMotion, EASE } from "@/lib/motion";
import { closeBanner, makeStore, setView, type View } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { BoxIcon, CloseIcon, GaugeIcon, InfoIcon, RouteIcon, StoreIcon } from "./icons";
import { Summary } from "./summary";
import { RoutesView } from "./routes-view";
import { ClientsView } from "./clients-view";
import { PickingView } from "./picking-view";

const NAV: { id: View; label: string; Icon: (p: { className?: string }) => React.ReactNode }[] = [
  { id: "resumen", label: "Resumen", Icon: GaugeIcon },
  { id: "rutas", label: "Rutas", Icon: RouteIcon },
  { id: "clientes", label: "Clientes", Icon: StoreIcon },
  { id: "picking", label: "Picking", Icon: BoxIcon },
];

const TITLES: Record<View, string> = {
  resumen: "Resumen del despacho",
  rutas: "Rutas del día",
  clientes: "Clientes",
  picking: "Hojas de picking",
};

export function App() {
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      <Shell />
    </Provider>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-ink">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="currentColor">
          <path d="M2 6h12v10H2zM14 10h4l4 4v2h-8z" />
          <circle cx="6" cy="18" r="2.2" />
          <circle cx="18" cy="18" r="2.2" />
        </svg>
      </span>
      <span className="font-display text-lg font-bold tracking-tight">
        Auto<span className="text-accent">Supply</span>Tech
      </span>
    </div>
  );
}

function Shell() {
  const view = useAppSelector((s) => s.ui.view);
  const dispatch = useAppDispatch();
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  // Entrada: logo, navegación y aviso en secuencia.
  useEffect(() => {
    if (reducedMotion() || !rootRef.current) return;
    const items = rootRef.current.querySelectorAll("[data-enter]");
    animate(items, { opacity: [0, 1], y: [14, 0], duration: 700, ease: EASE, delay: stagger(70) });
  }, []);

  // Cambio de vista: transición corta de opacidad y posición.
  useEffect(() => {
    if (reducedMotion() || !mainRef.current) return;
    animate(mainRef.current, { opacity: [0, 1], y: [10, 0], duration: 450, ease: EASE });
  }, [view]);

  return (
    <div ref={rootRef} className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface/60 px-4 py-6 lg:flex">
        <div data-enter>
          <Logo />
        </div>
        <nav aria-label="Secciones" className="mt-10 flex flex-col gap-1">
          {NAV.map(({ id, label, Icon }) => (
            <button
              key={id}
              data-enter
              type="button"
              onClick={() => dispatch(setView(id))}
              aria-current={view === id ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                view === id ? "bg-accent text-accent-ink" : "text-muted hover:bg-surface-2 hover:text-fg"
              }`}
            >
              <Icon className="size-5" />
              {label}
            </button>
          ))}
        </nav>
        <div data-enter className="mt-auto rounded-xl border border-line bg-bg/60 p-4 text-sm">
          <p className="text-muted">Despacho del</p>
          <p className="mt-0.5 font-semibold first-letter:uppercase">{dispatchLabel}</p>
        </div>
        <a
          data-enter
          href="https://forkode.vercel.app"
          className="mt-4 text-xs text-muted hover:text-accent"
        >
          Demo hecha por <span className="font-semibold text-fg">ForKode</span>
        </a>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-[600] flex items-center justify-between gap-4 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="lg:hidden" data-enter>
            <Logo />
          </div>
          <div className="hidden lg:block" data-enter>
            <h1 className="font-display text-xl font-bold">{TITLES[view]}</h1>
          </div>
          <span
            data-enter
            className="rounded-full border border-line px-3 py-1 font-mono text-xs text-muted"
          >
            Datos sintéticos
          </span>
        </header>

        <Banner />

        <main id="contenido" ref={mainRef} className="flex min-h-0 flex-1 flex-col">
          <h1 className="px-4 pt-5 font-display text-xl font-bold sm:px-6 lg:hidden">{TITLES[view]}</h1>
          {view === "resumen" && <Summary />}
          {view === "rutas" && <RoutesView />}
          {view === "clientes" && <ClientsView />}
          {view === "picking" && <PickingView />}
        </main>

        <footer className="border-t border-line px-4 py-4 text-xs text-muted sm:px-6 lg:hidden">
          Demo con datos sintéticos de una distribuidora ficticia. Hecha por{" "}
          <a href="https://forkode.vercel.app" className="font-semibold text-fg underline-offset-2 hover:underline">
            ForKode
          </a>
          .
        </footer>
      </div>

      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-[700] grid grid-cols-4 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
      >
        {NAV.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => dispatch(setView(id))}
            aria-current={view === id ? "page" : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
              view === id ? "text-accent" : "text-muted"
            }`}
          >
            <Icon className="size-5" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Banner() {
  const open = useAppSelector((s) => s.ui.bannerOpen);
  const dispatch = useAppDispatch();
  const ref = useRef<HTMLDivElement>(null);

  function close() {
    const el = ref.current;
    if (!el || reducedMotion()) {
      dispatch(closeBanner());
      return;
    }
    animate(el, {
      opacity: [1, 0],
      y: [0, -8],
      duration: 260,
      ease: "in(2)",
      onComplete: () => dispatch(closeBanner()),
    });
  }

  if (!open) return null;
  return (
    <div ref={ref} data-enter className="px-4 pt-4 sm:px-6">
      <div className="flex gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm">
        <InfoIcon className="mt-0.5 size-5 shrink-0 text-accent" />
        <p className="text-fg/90">
          En la operación real, los datos llegaban en archivos exportados desde SAP y se cargaban a mano. Lo ideal era un
          conector directo, pero el departamento no tenía acceso a la API. Esta demo carga datos sintéticos de una
          distribuidora ficticia.
        </p>
        <button
          type="button"
          onClick={close}
          aria-label="Cerrar aviso"
          className="-m-1 grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
        >
          <CloseIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}
