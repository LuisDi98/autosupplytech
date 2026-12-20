# AutoSupplyTech · demo

Demo pública de AutoSupplyTech, una herramienta para planificar el despacho diario de una distribuidora: rutas en el mapa, clientes por ruta y hojas de picking listas para imprimir.

Todos los datos son **sintéticos**: la distribuidora, los clientes, los productos, los lotes y los pedidos son inventados. La versión real cargaba archivos exportados desde SAP; esta demo carga sus datos de ejemplo al abrir la página.

## Qué muestra

- **Resumen:** entregas, rutas, kilos y líneas del día, y la carga de cada ruta.
- **Rutas:** mapa con el recorrido de cada ruta desde el centro de distribución, sus paradas en orden y un camión que lo recorre.
- **Clientes:** búsqueda y filtro por ruta; cada cliente abre su parada en el mapa.
- **Picking:** productos por ruta agrupados por lote, con la hoja en PDF.

## Tecnología

Next.js 16 (exportación estática), React 19, TypeScript, Tailwind CSS 4, Redux Toolkit, Leaflet, anime.js y jsPDF.

## Datos

- `npm run data` vuelve a generar `src/data/demo.json` con `scripts/generate-data.mjs` (semilla fija).
- Antes de cada build, `scripts/build-routes.mjs` calcula una vez la línea de cada ruta sobre calles reales y la guarda en `public/routes.json`. Si el servicio de rutas no responde, guarda líneas rectas entre paradas.

## Desarrollo

```bash
npm install
npm run dev
```

Hecho por [ForKode](https://forkode.vercel.app).
