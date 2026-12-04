# Arquitectura

## Visión general

Aplicación de una sola página, 100 % estática. No hay servidor de aplicación ni base de datos: el navegador descarga un JSON con los jugadores y ejecuta toda la lógica en cliente.

```text
BDFutbol (offline, solo desarrollo)
        │  scripts/collectors/bdfutbol.py
        ▼
data/raw/bdfutbol/*.json  (caché, no versionada)
        │  scripts/build_dataset.py
        ▼
data/players.json  ──fetch──►  js/app.js  ──►  DOM
                                   │
                                   ├── js/engine.js   (reglas puras)
                                   └── js/storage.js  (LocalStorage)
```

Durante la partida **no hay llamadas de red**: el único `fetch` ocurre al arrancar y carga un archivo del mismo origen. Bootstrap y el escudo también son locales.

## Módulos

### `js/engine.js`

Motor puro, sin DOM ni red. Exporta:

- `METRICS`: definición de `goals`, `matches` y `seasons`.
- `mulberry32(seed)`: RNG determinista inyectable.
- `pairKey(a, b)`: clave de par no ordenado.
- `metricValue(player, metric)`: valida enteros `>= 0`; devuelve `null` si el dato no sirve.
- `SportingHigherLower`: máquina de estados.

Estados:

```text
idle ──start()──► playing ──guess()──► revealed ──advance()──► playing
                                         │
                                         └──advance()──► gameover
```

Reglas implementadas:

- **Acierto**: `score += 1`, `streak += 1`, `bestStreak = max(...)`.
- **Fallo**: la racha vuelve a 0; al avanzar, `gameover`.
- **Empate**: no suma ni resta, la racha se conserva; al avanzar, sigue la partida.
- **Pares únicos**: `usedPairs` guarda `pairKey(current, next)`. Al elegir el siguiente se excluyen los pares ya usados. Si el jugador actual se queda sin rivales, se busca otro actual; si no existe ninguno, se vacía el registro y se continúa (modo infinito).
- **Ocultación**: `view().next.value` es `null` hasta que se revela la jugada, para que la interfaz no pueda mostrar la respuesta antes de tiempo.
- **Serialización**: `toJSON()` / `fromJSON()` permite guardar y restaurar la partida; si los ids ya no existen o los valores no son válidos, se devuelve una partida limpia en lugar de romper.

Todo el azar pasa por `this.rng`, por lo que los tests usan semillas fijas y son reproducibles.

### `js/storage.js`

- Clave versionada: `sporting-higher-lower:v1`.
- `sanitizeState` normaliza tipos, métricas y estadísticas; cualquier JSON corrupto se descarta.
- `loadState`, `saveState`, `saveGame`, `clearSavedGame`, `recordGame`, `resetStats`.
- `saveState` devuelve `false` si LocalStorage falla (modo privado, cuota); la app sigue jugable en memoria.

### `js/app.js`

- Carga `data/players.json` una sola vez con `cache: 'no-cache'`.
- Mapea el JSON a la lista de jugadores y crea una instancia del motor.
- Renderiza las pantallas `loading`, `error`, `start`, `game` y `gameover`.
- Guarda la partida tras cada jugada y las estadísticas al terminar.
- Gestiona teclado (`↑` / `↓`), diálogos nativos, foco y `aria-live`.
- Si falla el `fetch` (por ejemplo, `file://`), muestra un error explicativo en lugar de una pantalla vacía.

### `css/style.css`

Tema propio sobre Bootstrap 5: rojo Sporting, papel cálido, tarjetas, tipografía display y animaciones respetuosas con `prefers-reduced-motion`. Bootstrap se usa como base de normalización, botones y utilidades; el diseño visual es propio.

## Modelo de datos

`data/players.json`:

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-04T00:00:00Z",
  "scope": { "club": "Real Sporting de Gijón", "unit": "Totales oficiales por jugador con el primer equipo" },
  "source": { "name": "BDFutbol", "url": "https://www.bdfutbol.com/es/e/e34.html" },
  "totals": { "players": 800, "verified": 790, "partial": 10, "seasonsCovered": 106 },
  "players": [
    {
      "id": "3268",
      "name": "Enrique de Castro González",
      "nickname": "Quini",
      "displayName": "Quini",
      "matches": 521,
      "goals": 272,
      "seasons": 15,
      "firstSeason": "1968-1969",
      "lastSeason": "1979-1980",
      "verification": "verified",
      "sportingCode": "GIJ",
      "sourceUrl": "https://www.bdfutbol.com/es/j/j3268.html?p=stats"
    }
  ]
}
```

Reglas:

- `matches` es obligatorio y `>= 1` para entrar en el dataset.
- `goals` y `seasons` pueden ser `null`.
- `verification = "verified"` exige las tres métricas.
- El motor filtra por métrica en `eligiblePlayers()`, así que un jugador parcial puede jugar en la métrica que sí tiene.
- No se usan ceros de relleno.

## Persistencia

Dos capas en la misma entrada de LocalStorage:

1. `stats`: partidas jugadas, mejor marca, mejor racha, aciertos y empates acumulados.
2. `savedGame`: estado serializado del motor (`status`, ids, puntuación, pares usados, revelación).

Al terminar una partida, `recordGame` actualiza máximos y elimina `savedGame`. Al abandonar a mitad, la partida queda guardada y el inicio muestra **Continuar partida**.

## Decisiones de diseño

| Decisión | Motivo |
|---|---|
| Sin framework | Requisito del proyecto; menos peso y menos superficie de fallo. |
| Bootstrap vendorizado | Cero dependencias externas en tiempo de juego. |
| Motor separado del DOM | Tests rápidos y reutilización en Node. |
| JSON estático | GitHub Pages sin backend ni build. |
| `null` para desconocidos | Honestidad de datos; evita sesgos con ceros falsos. |
| Empate como *push* | Evita castigar una respuesta que no era ni mayor ni menor. |
| `pairKey` no ordenado | Un par A-B es el mismo que B-A. |
| RNG inyectable | Reproducibilidad de tests y facilidad para depurar. |
| Diálogos nativos | Accesibilidad y funcionamiento sin el JS de Bootstrap. |

## Límites conocidos

- El juego no usa fotos de jugadores; los avatares son iniciales generadas.
- La cifra agregada depende del criterio de BDFutbol. Otras fuentes pueden dar totales distintos si contabilizan de otra forma copas regionales u otras competiciones.
- El dataset se genera offline. Si BDFutbol cambia su HTML, hay que ajustar los parsers y regenerar.
- No hay backend: no se pueden enviar puntuaciones a un ranking global.
