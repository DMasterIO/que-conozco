# ¿Qué conozco?

Aplicación web para registrar los países y localidades que has visitado sobre un mapa del mundo interactivo, con métricas desglosadas por país, continente y mundo.

Dominio: [queconozco.com](https://queconozco.com)

## Características

- **Mapa del mundo interactivo** en SVG (sin API key): clic para marcar/desmarcar un país, doble clic para ver sus localidades, zoom con rueda/botones y arrastre para desplazarse.
- **Jerarquía de 3 niveles**: país → región → ciudad. En el detalle, las ciudades se agrupan por región (encabezados) y el nivel hoja es siempre una ciudad: nunca se baja a comuna, barrio o distrito. Puedes marcar el país completo o ciudad por ciudad.
- **Nombres en español e inglés**: ciudades y regiones se muestran traducidas según el idioma (Múnich/Munich, Londres/London, Pekín/Beijing, Nueva York/New York).
- **Métricas jerárquicas**: el porcentaje se calcula como `localidades visitadas / total` y se desglosa hacia arriba: país → continente → mundo.
- **Estadísticas**: resumen mundial, desglose por continente, "país más visitado", "país más raro" (el visitado con menos habitantes), % de población cubierta y ranking completo de países visitados.
- **Compartir en Instagram**: genera una imagen vertical (1080×1920) en tres diseños (completa, solo mapa, estadísticas) con mapa, métricas y país más visitado; descarga el PNG o comparte directo (Web Share API en móvil).
- **Configuración de colores del mapa**: visitado, no visitado, hover y borde (afecta solo al mapa, persistido).
- **Persistencia local**: tus marcas y colores se guardan en `localStorage`; exporta/importa una copia en JSON (validada) desde el menú.
- **Selección explícita**: tocar un país abre su panel (marcar país, quiero ir, ciudades); el mapa nunca marca por sí solo. Zoom con rueda/pellizco y puntos para países diminutos.

## Stack

- **React 19 + TypeScript** (Vite)
- **d3-geo + topojson-client + world-atlas**: render del mapa y proyecciones
- **Zustand** (middleware `persist`) para el estado
- **Tailwind CSS v4** para el diseño
- **Oxlint** para el linting

## Estructura

```
que-conozco/
├── index.html
├── vite.config.ts
├── package.json
├── public/
│   └── favicon.svg
├── scripts/
│   ├── gen-localities.mjs   # genera el dataset de ciudades a 3 niveles (GeoNames)
│   └── gen-population.mjs   # suma la población de ciudades por país (src/data/population.ts)
└── src/
    ├── main.tsx              # punto de entrada
    ├── App.tsx               # layout, header, modales y navegación
    ├── index.css             # estilos base (Tailwind)
    ├── types.ts              # tipos compartidos (City, CountryMeta, MapColors…)
    ├── store.ts              # estado global (zustand + persistencia)
    ├── data/                 # datasets generados
    │   └── countries.ts      # metadatos de países (código, nombre, continente, bandera)
    ├── lib/
    │   ├── countries.ts      # mapeos país/continente, ids por país y carga lazy de localidades
    │   ├── geo.ts            # TopoJSON → GeoJSON del mapa mundial
    │   ├── stats.ts          # cálculo de métricas y porcentajes
    │   └── share.ts          # render de la imagen para historias (canvas)
    └── components/
        ├── WorldMap.tsx      # mapa mundial (clic, hover, zoom, pan)
        ├── CountryList.tsx   # listado de países (búsqueda + filtro por continente)
        ├── CountryDetail.tsx # modal de localidades de un país
        ├── CountryZoomMap.tsx# mapa ampliado del país con puntos clicables
        ├── StatsPanel.tsx    # estadísticas (mundo, continentes, más visitado)
        ├── ColorConfig.tsx   # configurador de colores del mapa
        ├── ShareModal.tsx    # compartir en Instagram
        └── Modal.tsx         # contenedor de modal reutilizable
```

## Sistemas y subsistemas

### Marcado (marcar lugares)
- `WorldMap.tsx`: clic simple = alternar país; doble clic = abrir detalle; hover = tooltip con nombre y porcentaje.
- `CountryList.tsx`: listado con búsqueda y filtro por continente; botón "Ciudades" para entrar al detalle.
- `CountryDetail.tsx` + `CountryZoomMap.tsx`: mapa del país (zoom automático), puntos clicables con tooltip y lista de localidades con buscador.
- La identidad de cada localidad es su `id` de GeoNames (evita colisiones por nombres repetidos).

### Estadísticas (`StatsPanel.tsx` / `lib/stats.ts`)
- Resumen mundial, desglose por continente con barras de progreso y "país más visitado" (por cantidad de localidades visitadas).
- Ranking de todos los países visitados, "país más raro" (el visitado con menos habitantes) y % de población cubierta (habitantes de las ciudades visitadas ÷ habitantes de todas las ciudades del dataset). La población total por país vive en `src/data/population.ts`, generado por `scripts/gen-population.mjs`; la de las ciudades visitadas se calcula cargando el detalle de los países con marcas.

### Compartir (`ShareModal.tsx` / `lib/share.ts`)
- Renderiza una tarjeta vertical (1080×1920) en un `<canvas>` con el mapa, porcentaje mundial, países/localidades visitadas y país más visitado.

### Configuración (`ColorConfig.tsx`)
- Personaliza visitado / no visitado / hover / borde. Aplica solo al mapa y se persiste.

### Datos y persistencia (`store.ts`)
- Estado global con `zustand/persist` (clave `que-conozco-v1`).
- Exportar/importar JSON validado desde el menú (`lib/backup.ts`).
- Protección de datos (`lib/protect.ts`): al tener la primera marca se pide almacenamiento persistente al navegador (`navigator.storage.persist()`), y un aviso recuerda exportar una copia (a los 14 días de la primera marca, luego 30 días tras cada exportación; «Más tarde» lo pospone 7 días).
- Al abrir, las marcas guardadas con ids de un dataset anterior se remapean con `migration.json` (`lib/appStatus.ts`).

## Fuentes de datos

- **world-atlas**: geometría de los países (TopoJSON 110m).
- **world-countries** (procesado en `src/data/countries.ts`): códigos ISO, nombres (incl. español) y continente.
- **GeoNames** `cities15000` + `admin1CodesASCII` + `alternateNamesV2` (generado por `scripts/gen-localities.mjs` en `public/data/`): ciudades agrupadas por región (`admin1`), con nombres en español e inglés (`nEs`/`nEn`, `aEs`/`aEn`). El generador fusiona la aglomeración: un poblado cercano se absorbe en una ciudad claramente dominante (p. ej. Maipú/Ñuñoa → Santiago, arrondissements → París) y solo descarta lugares abandonados, derrumbados o históricos.

`scripts/gen-localities.mjs` produce `public/data/country-index.json` (ids por país, cargados una vez al arrancar), `public/data/<cca2>.json` (detalles con región, cargados bajo demanda al abrir un país) y `public/data/migration.json` (ids antiguos → ciudad actual, para migrar las marcas ya guardadas). El generador descarga los crudos de GeoNames la primera vez (los cachea en `GEONAMES_DIR`, por defecto `.cache/geonames`, ignorado por git); `src/data/countries.ts` se genera aparte.

## Licencias y privacidad

- Créditos y política de privacidad (ES/EN): `public/legal.html`, enlazada desde el modal «Créditos y privacidad». Si cambia lo que la app guarda o envía (analítica, cuentas, hosting), actualízala **antes** de publicar el cambio.
- Datos de ciudades (GeoNames, CC BY 4.0, modificados): `public/data/LICENSE.txt`.
- `src/data/countries.ts` y `src/data/microstates.ts` derivan de world-countries y se ofrecen bajo ODbL 1.0.
- `public/third-party-licenses.txt` se genera en cada build (`scripts/gen-licenses.mjs`).

## Datos y caché

Los JSON de `public/data` se piden con `?v=<hash del contenido>` (ver `vite.config.ts`), así que regenerar el dataset (`npm run data`) invalida la caché del navegador y del service worker sin tocar nada más. Las marcas guardadas se remapean con `migration.json` una vez por versión de datos (`migratedWith` en el store).

## Pruebas

`npm test` (unitarias, vitest) y `npm run test:e2e` (Playwright; primera vez: `npx playwright install chromium`).

## Desarrollo

```bash
npm install       # instalar dependencias
npm run dev       # servidor de desarrollo (HMR)
npm run build     # compilar para producción
npm run lint      # linting (oxlint)
npm run preview   # previsualizar la build de producción
```
