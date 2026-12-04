# Fuentes de datos y metodología

## Fuente primaria: BDFutbol

- Club: <https://www.bdfutbol.com/es/e/e34.html> (`e34` = Real Sporting de Gijón).
- Estadísticas por jugador: `https://www.bdfutbol.com/es/j/j<ID>.html?p=stats`.
- Plantillas por temporada: `https://www.bdfutbol.com/es/t/t<AAAA>-<AA>34.html`.

### Qué se extrae exactamente

En la página `?p=stats` de cada futbolista hay dos tablas relevantes:

1. **Por competición** (`Tipo | 1ª | 2ª | … | COP | EURO`). Se usa solo como referencia: mezcla toda la carrera del jugador y no distingue el club.
2. **Por club** (`Tipo | GIJ/SPR | BAR | …`). Es la que se usa para el juego. Cada columna es un club y las filas incluyen `Temporadas`, `Partidos Jugados` y `Goles`.

La columna del Sporting se identifica por el escudo `../../i/eg/34.png` (primer equipo) y no por el texto `SPO`, porque el código cambia con las épocas (`GIJ`, `SPR`, `SPO`). El filial usa `102.png` y se descarta explícitamente para no sumar partidos del Sporting B.

Ejemplo verificado (Quini, id `3268`, consulta del 4 de diciembre de 2026):

| Campo | Valor |
|---|---:|
| Partidos oficiales con el Sporting | **521** |
| Goles oficiales con el Sporting | **272** |
| Temporadas | **15** |

La tabla por competición de su carrera completa suma 541 partidos de liga (448 en 1ª + 93 en 2ª), 80 de Copa y 23 europeos. La tabla por club reparte esos totales entre Sporting y Barcelona; la columna del Sporting (521 partidos, 272 goles) es la que usa el juego. Esto confirma que **la tabla por club agrega todas las competiciones oficiales**, no solo la liga.

### Criterio de competiciones

BDFutbol agrega las competiciones oficiales que reconoce para cada club: liga (Primera, Segunda y categorías históricas), Copa del Rey, competiciones europeas y otras competiciones oficiales según la época. El juego no reinterpreta ni pondera esos datos: muestra el total tal cual.

Consecuencia honesta: dos fuentes pueden discrepar si contabilizan de forma distinta copas regionales, promociones o torneos antiguos. El proyecto documenta la fuente y no presenta las cifras como un canon absoluto.

### Cobertura temporal

El colector detecta todas las temporadas enlazadas desde la página del club. En la recolección de referencia se cubrieron **106 temporadas** (desde 1916-17 hasta la actualidad). La disponibilidad de plantillas y de estadísticas por club disminuye en las primeras décadas; los jugadores sin datos suficientes se excluyen y se contabilizan en `data/coverage.json`.

## Proceso de recolección

`scripts/collectors/bdfutbol.py`:

- Respeta `robots.txt`: las rutas de club (`/es/e/`) y jugador (`/es/j/`) no están prohibidas; sí lo están las rutas de API y archivos.
- Aplica un retardo configurable (`--delay`, por defecto 0,6 s), reintentos con *backoff* y un `User-Agent` identificable.
- Cachea las páginas de plantilla en `data/raw/bdfutbol/seasons/` y el resultado agregado en JSON. Las páginas de jugador no se conservan: solo se guarda el dato extraído, para minimizar la copia de contenido ajeno.
- Reanuda automáticamente: las temporadas y jugadores ya procesados se saltan.

`scripts/build_dataset.py`:

- Cruza las plantillas (para `firstSeason` / `lastSeason` y detectar el universo de jugadores) con los totales por club.
- Incluye solo jugadores con al menos un partido oficial.
- Guarda `null` cuando falta un dato; nunca rellena con 0.
- Genera `data/players.json`, `data/coverage.json` y `docs/COVERAGE.md`.

`scripts/validate_dataset.py`:

- Comprueba esquema, tipos, unicidad, mínimos de cobertura y anclajes históricos conocidos (Quini).

## Fuentes de contraste

- **Wikipedia en español**, anexo de futbolistas del Real Sporting: <https://es.wikipedia.org/wiki/Anexo:Futbolistas_del_Real_Sporting_de_Gij%C3%B3n>. Separa Primera y Segunda y sirve para contrastar totales de liga (por ejemplo, Quini: 165 goles en 348 partidos de Primera y 66 en 93 de Segunda). **No se usa como fuente primaria** porque no ofrece el total de todas las competiciones por club.
- **BDFutbol, tabla por competición**, para comprobar que el total por club es coherente con la suma de competiciones.

## Imágenes

El proyecto **no usa fotos reales de jugadores**. Los avatares son iniciales generadas en CSS a partir del nombre. Así se evitan problemas de derechos de imagen y licencias.

Si en el futuro se añadieran fotos de Wikimedia Commons, la política sería: descargarlas al repositorio, guardar autor, licencia y URL de origen, y nunca enlazarlas en caliente durante la partida. No se ha implementado porque no es necesario para jugar.

## Derechos y uso responsable

- El código de este proyecto es MIT.
- Los datos pertenecen a BDFutbol y a sus fuentes. Este proyecto publica únicamente agregados factuales (partidos, goles, temporadas) con fines informativos y educativos.
- `data/raw/` (HTML descargado) está excluido de Git y no se redistribuye.
- BDFutbol no patrocina, avala ni participa en este proyecto.
- Si BDFutbol solicita la retirada o el cese de la recolección, debe atenderse y sustituirse la fuente.

## Reproducibilidad

```bash
python -m pip install -r requirements.txt
python scripts/collectors/bdfutbol.py --delay 0.6
python scripts/build_dataset.py
python scripts/validate_dataset.py
```

La fecha de generación queda registrada en `generatedAt`, visible también en el pie de la web.
