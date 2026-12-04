# CHANGELOG

Todos los cambios relevantes del proyecto. Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y versionado semántico.

## [1.0.0] — 2026-12-04

Primera versión completa y jugable.

### Añadido — Fase 1: datos históricos

- Colector `scripts/collectors/bdfutbol.py` con caché de plantillas, reanudación, *rate limiting* configurable, reintentos con *backoff* y `User-Agent` identificable.
- Descubrimiento de **106 temporadas** (1916-1917 … 2026-2027) desde la página del club `e34`.
- Extracción de **939** jugadores únicos y de sus totales por club desde la tabla `?p=stats`.
- Selección de la columna del primer equipo por escudo `34.png`; exclusión explícita del filial (`102.png`).
- `scripts/build_dataset.py` para cruzar plantillas y totales, generar `data/players.json`, `data/coverage.json` y `docs/COVERAGE.md`.
- `scripts/validate_dataset.py` con comprobación de esquema, tipos, unicidad, mínimos de cobertura y anclajes históricos.
- Dataset final: **877 jugadores** con al menos un partido oficial; 5.351 goles y 47.301 partidos agregados; valores desconocidos como `null`.
- Anclaje verificado de Quini: 521 partidos, 272 goles y 15 temporadas con el Sporting.

### Añadido — Fase 2: motor

- `js/engine.js`: máquina de estados `idle → playing → revealed → playing/gameover`.
- RNG `mulberry32` inyectable y determinista.
- Tres métricas: goles, partidos y temporadas.
- Empates tratados como *push*: no suman, no restan y conservan la racha.
- Prohibición de pares repetidos, con reinicio seguro al agotarse para mantener el modo infinito.
- Ocultación del valor del siguiente jugador hasta la revelación.
- Serialización y restauración tolerante a datos inválidos.
- 14 tests unitarios del motor.

### Añadido — Fase 3: interfaz

- `index.html` de una sola página con pantallas de carga, error, inicio, juego y resultado final.
- `css/style.css` con tema rojo/blanco, tarjetas, HUD, animaciones respetuosas con `prefers-reduced-motion` y diseño responsive.
- `js/app.js`: carga del dataset, render, flujo de juego, teclado (`↑`/`↓`), diálogos nativos, foco, `aria-live` y manejo de errores.
- Bootstrap 5.3.3 vendorizado en local; escudo original en SVG y avatares de iniciales.
- Pantalla de estadísticas y récord personal.
- Botón para compartir el resultado por portapapeles.

### Añadido — Fase 4: persistencia

- `js/storage.js` con clave versionada `sporting-higher-lower:v1`.
- Saneado de estado y tolerancia a JSON corrupto, modo privado o cuota llena.
- Partida guardada y botón **Continuar partida**.
- Estadísticas acumuladas: partidas, mejor marca, mejor racha, aciertos y empates.
- 8 tests de persistencia.

### Añadido — Fase 5: integración y pruebas

- `tests/js/integration.test.js`: comprobación de idioma, viewport, assets locales, ausencia de CDN, ids del DOM, esquema del dataset, anclaje de Quini y 300 rondas por métrica.
- `tests/python/test_data_pipeline.py`: normalización, parsers, descarte del filial, filtrado, `null` en vez de cero y orden del dataset.
- Prueba real en Chrome headless mediante CDP: inicio, partida, revelación, teclado, diálogo de estadísticas, persistencia tras recarga, final de partida y viewport móvil de 375 px sin desbordamiento horizontal.
- Resultado: **30 tests JS**, **10 tests Python**, dataset válido y sin errores de consola.

### Añadido — Fase 6: despliegue

- `.nojekyll` y rutas relativas para GitHub Pages en raíz o subdirectorio.
- Sin paso de build: se publica la carpeta tal cual.
- `docs/DEPLOYMENT.md` con instrucciones para GitHub Pages, Netlify, Vercel, Cloudflare Pages y servidor propio.

### Añadido — Fase 7: documentación y entrega

- `README.md`, `docs/ARCHITECTURE.md`, `docs/DATA_SOURCES.md`, `docs/DEVELOPMENT.md`, `docs/COVERAGE.md`, `PROJECT_STATE.md` y este changelog.
- `requirements.txt`, `.gitignore` (excluye `data/raw/` y artefactos), `LICENSE` MIT.
- `package.json` con scripts de test, servidor, recolección, dataset y validación.

### Notas

- Proyecto de aficionado, no oficial. Sin afiliación al Real Sporting de Gijón ni a BDFutbol.
- Los datos pertenecen a sus fuentes y se publican como agregados factuales con fines informativos y educativos.
- `data/raw/` no se versiona por tamaño y por respeto al contenido de origen.

## [No publicado]

### Pendiente

- Actualización anual de datos y revisión de cobertura.
