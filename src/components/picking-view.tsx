"use client";

import { animate, stagger } from "animejs";
import { useEffect, useMemo, useRef, useState } from "react";
import { demo, dispatchLabel, fmt, routesByCode } from "@/lib/data";
import { EASE, reducedMotion } from "@/lib/motion";
import { useAppSelector } from "@/store/hooks";
import { PrinterIcon } from "./icons";

type PickRow = { product: string; name: string; lot: string; qty: number; unit: string; grossKg: number; netKg: number };

function pickingFor(route: string): PickRow[] {
  const map = new Map<string, PickRow>();
  demo.lines
    .filter((l) => l.route === route)
    .forEach((l) => {
      const key = `${l.product}|${l.lot}`;
      const row = map.get(key);
      if (row) {
        row.qty += l.qty;
        row.grossKg += l.grossKg;
        row.netKg += l.netKg;
      } else {
        map.set(key, { product: l.product, name: l.name, lot: l.lot, qty: l.qty, unit: l.unit, grossKg: l.grossKg, netKg: l.netKg });
      }
    });
  return [...map.values()].sort((a, b) => a.product.localeCompare(b.product) || a.lot.localeCompare(b.lot));
}

const kg = (n: number) => fmt(Math.round(n * 10) / 10);

export function PickingView() {
  const current = useAppSelector((s) => s.ui.route);
  const [route, setRoute] = useState(current);
  const [printing, setPrinting] = useState(false);
  const tableRef = useRef<HTMLTableSectionElement>(null);
  const r = routesByCode[route];
  const rows = useMemo(() => pickingFor(route), [route]);
  const totals = useMemo(
    () => rows.reduce((t, x) => ({ qty: t.qty + x.qty, gross: t.gross + x.grossKg, net: t.net + x.netKg }), { qty: 0, gross: 0, net: 0 }),
    [rows],
  );

  useEffect(() => {
    if (!tableRef.current || reducedMotion()) return;
    animate(tableRef.current.querySelectorAll("tr"), {
      opacity: [0, 1],
      x: [-10, 0],
      duration: 420,
      ease: EASE,
      delay: stagger(22),
    });
  }, [route]);

  async function printSheet() {
    setPrinting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ unit: "pt", format: "letter" });
      doc.setFillColor(11, 22, 32);
      doc.rect(0, 0, 612, 70, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("AutoSupplyTech · Hoja de picking", 40, 32);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Ruta ${r.code} ${r.name} · transporte ${r.transport} · despacho del ${dispatchLabel}`, 40, 52);
      autoTable(doc, {
        startY: 90,
        head: [["Código", "Denominación", "Lote", "Cantidad", "UV", "Peso bruto (kg)", "Peso neto (kg)"]],
        body: rows.map((x) => [x.product, x.name, x.lot, String(x.qty), x.unit, kg(x.grossKg), kg(x.netKg)]),
        foot: [["", "Total", "", String(totals.qty), "", kg(totals.gross), kg(totals.net)]],
        styles: { fontSize: 9, cellPadding: 5 },
        headStyles: { fillColor: [245, 165, 36], textColor: [26, 18, 0] },
        footStyles: { fillColor: [230, 233, 236], textColor: [11, 22, 32] },
        columnStyles: { 3: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
      });
      doc.setTextColor(110, 120, 130);
      doc.setFontSize(8);
      doc.text("Datos sintéticos de una distribuidora ficticia. Demo de AutoSupplyTech hecha por ForKode.", 40, 770);
      doc.save(`picking-${r.code}.pdf`);
    } finally {
      setPrinting(false);
    }
  }

  return (
    <div className="flex-1 px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Ruta">
        {demo.routes.map((x) => (
          <button
            key={x.code}
            type="button"
            role="tab"
            aria-selected={x.code === route}
            onClick={() => setRoute(x.code)}
            className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${
              x.code === route ? "border-fg bg-surface-2" : "border-line text-muted hover:text-fg"
            }`}
          >
            <span className="size-2.5 rounded-full" style={{ background: x.color }} />
            {x.code}
            <span className="hidden font-normal sm:inline">{x.name}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="font-mono text-xs text-muted">transporte {r.transport}</p>
          <h2 className="mt-1 font-display text-lg font-bold">
            {r.code} · {r.name}
          </h2>
          <p className="tabular mt-1 text-sm text-muted">
            {rows.length} productos · {fmt(totals.qty)} unidades · <span className="text-fg">{kg(totals.gross)} kg brutos</span>
          </p>
        </div>
        <button
          type="button"
          onClick={printSheet}
          disabled={printing}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          <PrinterIcon className="size-4" />
          {printing ? "Generando PDF…" : "Imprimir hoja de picking"}
        </button>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="px-4 py-3 font-semibold">Código</th>
              <th scope="col" className="px-4 py-3 font-semibold">Denominación</th>
              <th scope="col" className="px-4 py-3 font-semibold">Lote</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Cantidad</th>
              <th scope="col" className="px-4 py-3 font-semibold">UV</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Peso bruto</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Peso neto</th>
            </tr>
          </thead>
          <tbody ref={tableRef}>
            {rows.map((x) => (
              <tr key={`${x.product}-${x.lot}`} className="border-b border-line/60 hover:bg-surface-2">
                <td className="px-4 py-2.5 font-mono text-xs text-muted">{x.product}</td>
                <td className="px-4 py-2.5 font-semibold">{x.name}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{x.lot}</td>
                <td className="tabular px-4 py-2.5 text-right">{x.qty}</td>
                <td className="px-4 py-2.5 text-muted">{x.unit}</td>
                <td className="tabular px-4 py-2.5 text-right">{kg(x.grossKg)} kg</td>
                <td className="tabular px-4 py-2.5 text-right text-muted">{kg(x.netKg)} kg</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td className="px-4 py-3" colSpan={3}>
                Total de la ruta
              </td>
              <td className="tabular px-4 py-3 text-right">{fmt(totals.qty)}</td>
              <td />
              <td className="tabular px-4 py-3 text-right text-accent">{kg(totals.gross)} kg</td>
              <td className="tabular px-4 py-3 text-right">{kg(totals.net)} kg</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
