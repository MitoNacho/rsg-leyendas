# Sporting Higher or Lower

Juego web estático para adivinar estadísticas históricas del **Real Sporting de Gijón**. Se muestra un futbolista con una cifra oficial (goles, partidos o temporadas) y hay que decidir si el siguiente tuvo **más** o **menos**.

- Sin frameworks de frontend, sin backend y sin base de datos.
- HTML5 + CSS3 + JavaScript vanilla + Bootstrap 5 vendorizado.
- Funciona como sitio estático (GitHub Pages, Netlify, cualquier servidor de archivos).
- Datos reales extraídos de **BDFutbol**, con verificación y cobertura documentadas.
- No se inventan ni se rellenan datos: los valores desconocidos son `null`.

## Demo local

El juego carga `data/players.json` con `fetch`, así que **no abras `index.html` con `file://`**. Sirve la carpeta por HTTP:

```bash
# Python
python -m http.server 8000

# o Node
npx serve .
```

Abre <http://localhost:8000>.

## Cómo se juega

1. Elige la estadística: goles, partidos o temporadas con el primer equipo.
2. Verás un jugador y su cifra. El siguiente jugador aparece con el valor oculto.
3. Pulsa **Más alto** o **Más bajo** (o usa `↑` / `↓`).
4. Acierto: +1 punto y la racha sube. Fallo: fin de la partida.
5. Empate: no suma ni resta, la racha se mantiene y se avanza de ronda.
6. Ningún par de jugadores se repite mientras queden combinaciones disponibles. El modo es infinito.

El progreso y las estadísticas se guardan en `LocalStorage`. Si cierras la pestaña, puedes continuar la partida desde el inicio.

## Funcionalidades

- Tres métricas jugables y modo clásico infinito.
- Empates tratados como *push* (sin penalización).
- Prohibición de pares repetidos y reinicio seguro si se agotan.
- Persistencia versionada y tolerante a datos corruptos o almacenamiento bloqueado.
- Interfaz responsive, con foco visible, navegación por teclado, `aria-live`, diálogos nativos y soporte de `prefers-reduced-motion`.
- Pantalla de estadísticas, récord personal, racha y resultado compartible.
- Carga offline de Bootstrap y de todos los assets: ninguna CDN durante la partida.
- Pipeline reproducible de recolección, normalización, validación y cobertura.

## Datos

Fuente primaria: [BDFutbol · Real Sporting de Gijón](https://www.bdfutbol.com/es/e/e34.html). Para cada jugador se usa la tabla **por club** de su página de estadísticas (`?p=stats`) y se toma la columna del primer equipo (escudo `34.png`, nunca la del filial `102.png`).

- Ámbito: partidos y goles oficiales con el primer equipo en **todas las competiciones** incluidas por BDFutbol (liga, copa y competiciones europeas).
- Campo `seasons`: temporadas en el primer equipo según la misma tabla.
- `verification`: `verified` (partidos, goles y temporadas) o `partial` (falta alguna métrica).
- Los jugadores sin partidos oficiales no entran en el juego.
- Los valores ausentes se guardan como `null`; **nunca como cero**.

Más detalle: [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) y [`docs/COVERAGE.md`](docs/COVERAGE.md).

> Proyecto de aficionado, no oficial. No está afiliado al Real Sporting de Gijón ni a BDFutbol. Las cifras agregadas pueden diferir de otras fuentes según el criterio de contabilización de competiciones.

## Estructura

```text
.
├── index.html                 # aplicación (una sola página)
├── css/style.css              # estilos propios
├── js/
│   ├── engine.js              # motor puro del juego (testeable en Node)
│   ├── storage.js             # persistencia en LocalStorage
│   └── app.js                 # interfaz y conexión motor ↔ DOM
├── assets/
│   ├── vendor/                # Bootstrap 5 local
│   └── logos/shield.svg       # escudo original del proyecto
├── data/
│   ├── players.json           # dataset público que consume la web
│   ├── coverage.json          # informe de cobertura
│   └── raw/                   # caché de recolección (ignorada por Git)
├── scripts/
│   ├── collectors/bdfutbol.py # colector con caché, throttle y reintentos
│   ├── build_dataset.py       # normalización y generación del JSON
│   └── validate_dataset.py    # validación del dataset
├── tests/
│   ├── js/                    # Node test runner
│   └── python/                # unittest
├── docs/                      # arquitectura, fuentes, desarrollo, despliegue
├── .nojekyll                  # GitHub Pages
└── PROJECT_STATE.md           # estado real del proyecto
```

## Desarrollo

Requisitos: Python 3.11+ y Node 20+.

```bash
python -m pip install -r requirements.txt
```

### Tests

```bash
# Motor, persistencia e integración (incluye el dataset real)
npm test

# Parsers y pipeline de datos
python -m unittest discover -s tests/python -v

# Validación del dataset
python scripts/validate_dataset.py
```

### Regenerar los datos

El colector hace peticiones moderadas a BDFutbol, cachea las plantillas y reanuda donde lo dejó:

```bash
python scripts/collectors/bdfutbol.py --delay 0.6
python scripts/build_dataset.py
python scripts/validate_dataset.py
```

`data/raw/` no se versiona (HTML pesado y no redistribuible). El resultado público y versionado es `data/players.json`.

## Despliegue en GitHub Pages

1. Sube el contenido de esta carpeta a un repositorio.
2. En **Settings → Pages**, elige la rama principal y la carpeta raíz (`/`).
3. No hay paso de build: se sirve `index.html` directamente. `.nojekyll` evita que Jekyll ignore archivos.
4. Todas las rutas son relativas; funciona en la raíz del dominio o en `usuario.github.io/repositorio/`.

Instrucciones completas en [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Licencia

Código bajo licencia MIT (ver `LICENSE`). Los datos pertenecen a sus fuentes; este proyecto solo publica agregados factuales con fines informativos y educativos.
