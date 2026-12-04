# PROJECT STATE

> Estado real del proyecto. Última verificación: **2026-12-04**. No confiar en este archivo sin ejecutar los tests.

## Fase actual

**Entrega completada** — fases 0 a 7 terminadas y verificadas.

## Fases completadas

- [x] **Fase 0 — Análisis y planificación.** Entorno comprobado, estructura creada, fuente y esquema decididos.
- [x] **Fase 1 — Datos.** Colector de BDFutbol con caché y *rate limiting*; 106 temporadas, 939 jugadores detectados, 939 registros extraídos, 877 incluidos en el juego. Dataset validado y anclaje de Quini comprobado (521 partidos / 272 goles / 15 temporadas).
- [x] **Fase 2 — Motor.** Máquina de estados, RNG determinista, empates como *push*, pares únicos, serialización y 14 tests unitarios.
- [x] **Fase 3 — Interfaz.** Una sola página responsive y accesible, tres métricas, tarjetas, HUD, pantalla final, diálogos nativos, teclado y `aria-live`.
- [x] **Fase 4 — Persistencia.** LocalStorage versionado, estado saneado, partida reanudable, estadísticas y récords.
- [x] **Fase 5 — Integración y pruebas.** 30 tests JavaScript, 10 tests Python, validación del dataset y prueba real en Chrome headless (inicio, jugada, revelación, teclado, recarga y continuación).
- [x] **Fase 6 — GitHub Pages.** Bootstrap vendorizado, rutas relativas, `.nojekyll`, sin build ni red durante la partida.
- [x] **Fase 7 — Documentación y entrega.** README, arquitectura, fuentes, desarrollo, despliegue, cobertura, licencia, changelog y estado.

## Últimos tests ejecutados

| Comando | Resultado |
|---|---|
| `node --test tests/js/engine.test.js tests/js/storage.test.js tests/js/integration.test.js` | **30 pasan, 0 fallan** |
| `python -m unittest discover -s tests/python -v` | **10 pasan, 0 fallan** |
| `python scripts/validate_dataset.py` | **Válido: 877 jugadores** (877 con goles, 877 con partidos) |
| Chrome headless + CDP (`http://127.0.0.1:8765/`) | Inicio, jugada, revelación, teclado, persistencia, final, estadísticas y viewport móvil (375 px) correctos; sin errores de consola |

## Cobertura del dataset

| Métrica | Valor |
|---|---:|
| Temporadas con plantilla | 106 (1916-1917 … 2026-2027) |
| Jugadores únicos detectados | 939 |
| Registros extraídos de BDFutbol | 939 |
| Jugadores jugables | 877 |
| Verificación completa | 877 |
| Verificación parcial | 0 |
| Descartados sin partidos oficiales | 62 |
| Goles agregados | 5.351 |
| Partidos agregados | 47.301 |

Detalle por jugador y motivos de descarte: `data/coverage.json` y `docs/COVERAGE.md`.

## Errores conocidos

- No hay errores de código abiertos en los tests actuales.
- **Limitación de fuente:** las cifras son las de BDFutbol. Otras fuentes pueden diferir si contabilizan de otra forma copas regionales, promociones o torneos antiguos. No se presentan como canon absoluto.
- **Cobertura histórica irregular:** en las primeras décadas hay menos datos y plantillas incompletas. Los jugadores sin partidos oficiales registrados se excluyen; nunca se rellenan con cero.
- **Sin ranking global:** al ser 100 % estático, las estadísticas viven solo en el navegador.
- **Caché pesada:** `data/raw/` supera los 100 MB y está excluida de Git. Para regenerar datos hace falta ejecutar el colector.
- **Dependencia del HTML de BDFutbol:** si cambian sus tablas, hay que actualizar los parsers y sus tests.
- `websearch` devolvió HTTP 402 en este entorno; la investigación se hizo con acceso HTTP directo a fuentes documentadas.

## Decisiones técnicas

1. **Aplicación en la raíz del repositorio** para que GitHub Pages sirva el juego directamente, con rutas relativas y sin build.
2. **Bootstrap 5 vendorizado** en `assets/vendor/`; cero CDN y cero peticiones externas durante la partida. El único `fetch` carga `data/players.json` del mismo origen.
3. **BDFutbol como fuente primaria.** Se usa la tabla *por club* de `?p=stats` y la columna del primer equipo identificada por el escudo `34.png`. Se descarta explícitamente el filial (`102.png`). Esa tabla agrega todas las competiciones oficiales, no solo liga.
4. **Esquema JSON v1** con `verification: "verified" | "partial"`; los valores desconocidos son `null`, nunca `0`. El motor filtra por métrica.
5. **Motor puro separado del DOM**, con RNG inyectable, serialización y tests rápidos en Node.
6. **Persistencia versionada** en `sporting-higher-lower:v1`, con saneado de tipos y degradación limpia si LocalStorage falla.
7. **Sin fotos reales:** avatares de iniciales generados. Se evitan derechos de imagen.
8. **Tests sin red:** Node test runner para motor/persistencia/integración estática y `unittest` para parsers y normalización. La prueba de navegador es una comprobación manual documentada, no depende de frameworks pesados.

## Próximos pasos (mantenimiento)

1. Actualizar datos al cerrar cada temporada:
   ```bash
   python scripts/collectors/bdfutbol.py --delay 0.6
   python scripts/build_dataset.py
   python scripts/validate_dataset.py
   npm test
   ```
2. Revisar `docs/COVERAGE.md` y `data/coverage.json` si aparecen jugadores parciales o descartes nuevos.
3. Si BDFutbol cambia el HTML, ajustar `parse_squad` / `parse_player_page` y añadir un fragmento de prueba al `unittest`.
4. Publicar en GitHub Pages según `docs/DEPLOYMENT.md`.
