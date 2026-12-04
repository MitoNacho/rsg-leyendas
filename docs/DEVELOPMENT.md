# Desarrollo

## Requisitos

- Python 3.11 o superior (probado con 3.14.5).
- Node.js 20 o superior (probado con 24.15.0).
- Git (opcional, para publicar).

## Puesta en marcha

```powershell
# Dependencias del pipeline (no se usan en el navegador)
python -m pip install -r requirements.txt

# Servir la web
python -m http.server 8000
```

Abre <http://localhost:8000>. No uses `file://`: el navegador bloquea `fetch('data/players.json')` por CORS y la app mostrará una pantalla de error explicativa.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm test` | Tests del motor, persistencia e integración con el dataset real. |
| `npm run test:py` | Tests de parsers y pipeline de datos. |
| `npm run validate` | Valida `data/players.json`. |
| `npm run collect` | Recolecta desde BDFutbol (reanudable). |
| `npm run dataset` | Regenera `data/players.json` y la cobertura. |
| `npm run serve` | Servidor estático en el puerto 8000. |

En PowerShell, si los caracteres españoles salen mal en la consola:

```powershell
$env:PYTHONIOENCODING = "utf-8"
```

## Tests

El objetivo es que los tests no dependan de la red.

### JavaScript (`node --test`)

- `tests/js/engine.test.js`: reglas, empates, pares únicos, ocultación del valor, serialización, agotamiento de pares.
- `tests/js/storage.test.js`: estado por defecto, JSON corrupto, tipos inválidos, récords, cuota llena.
- `tests/js/integration.test.js`: ids del DOM, assets locales, ausencia de CDN, esquema del dataset, anclaje de Quini y 300 rondas con cada métrica.

### Python (`unittest`)

- Normalización de temporadas y enteros con sufijos de ranking (`160 (#244)`).
- Parser de plantillas con enlaces `/j/jNNN.html`.
- Parser de la tabla por club, incluyendo el descarte del filial (`102.png`).
- Constructor del dataset: filtrado, verificación, `null` en vez de cero, orden y cobertura.

### Validación del dataset

`scripts/validate_dataset.py` comprueba:

- `schemaVersion`, `generatedAt` y `source`.
- Campos obligatorios y tipos.
- Al menos 100 jugadores y 100 con goles/partidos.
- Ids únicos.
- `matches >= 1` en todos los incluidos.
- `verified` implica goles y temporadas presentes.
- Anclajes: Quini (521 partidos, 272 goles, 15 temporadas).

### Prueba de humo en navegador

Los tests anteriores no necesitan navegador. Para comprobar la integración real:

1. Sirve la carpeta con `python -m http.server 8000`.
2. Abre `http://localhost:8000` con la consola de DevTools vacía.
3. Comprueba: inicio con 877 futbolistas, partida nueva, valor del siguiente oculto (`?`), revelación al pulsar, flechas `↑`/`↓`, botón siguiente, recarga y **Continuar partida**, diálogo de estadísticas, final de partida y **Jugar otra vez**.
4. En DevTools, activa el modo móvil (375 × 812) y verifica que no hay scroll horizontal y que las tarjetas y botones ocupan el ancho disponible.

La entrega se verificó con Chrome headless mediante el protocolo DevTools: flujo completo, persistencia tras recarga, final de partida, estadísticas y viewport móvil, sin errores de consola.

## Pipeline de datos

1. **Recolectar** (`scripts/collectors/bdfutbol.py`)
   - Descubre temporadas desde `e34.html`.
   - Descarga plantillas (`tAAAA-AA34.html`) y extrae jugadores.
   - Consulta la página `?p=stats` de cada jugador y lee la columna del primer equipo.
   - Guarda caché y permite reanudar.

2. **Construir** (`scripts/build_dataset.py`)
   - Cruza plantillas y totales.
   - Genera `data/players.json`, `data/coverage.json`, `docs/COVERAGE.md`.

3. **Validar** (`scripts/validate_dataset.py`)
   - Falla con código 1 si el dataset no cumple el contrato.

### Añadir una temporada nueva

```bash
python scripts/collectors/bdfutbol.py
python scripts/build_dataset.py
python scripts/validate_dataset.py
npm test
```

El colector saltará todo lo cacheado y solo pedirá lo nuevo.

### Cambiar el HTML de BDFutbol

Los parsers están aislados en `scripts/collectors/bdfutbol.py`:

- `parse_squad(html, season)` busca la tabla con cabecera `Apodo y Nombre`.
- `parse_player_page(html, player_id)` busca la tabla con primera columna `Tipo`, localiza la columna del escudo `34.png` y lee `Temporadas`, `Partidos Jugados` y `Goles`.

Si cambian los selectores, actualiza los tests de `tests/python/test_data_pipeline.py` con un fragmento representativo del nuevo HTML.

## Estilo de código

- JavaScript: módulos ES, sin dependencias de runtime, funciones pequeñas y nombres en inglés para la API del motor; textos de interfaz en español.
- Python: tipos en las firmas públicas, `pathlib`, `json` con `ensure_ascii=False`, escritura atómica mediante archivo temporal.
- CSS: variables en `:root`, mobile-first en la práctica, sin `!important` salvo en utilidades de accesibilidad y ocultación.
- Accesibilidad: todo control nuevo debe ser alcanzable con teclado y tener nombre accesible.

## Problemas frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| “No se pudo leer data/players.json” | Abierto con `file://` | Sirve por HTTP. |
| El dataset tiene pocos jugadores | Recolección interrumpida | Vuelve a ejecutar el colector; reanuda. |
| `parse_player_page` devuelve `null` | Tabla o escudo cambiados | Revisa el HTML cacheado y actualiza el parser. |
| No aparece “Continuar partida” | No hay partida guardada o se terminó | Empieza una nueva. |
| LocalStorage no guarda | Modo privado o cuota | El juego sigue funcionando en memoria. |
| Caracteres raros en consola | Codificación de PowerShell | `$env:PYTHONIOENCODING="utf-8"`. |
