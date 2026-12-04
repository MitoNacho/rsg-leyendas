# Cobertura de datos

Generado automáticamente por `scripts/build_dataset.py` el 2026-12-04T15:10:51Z.

## Resumen

| Métrica | Valor |
|---|---:|
| Temporadas con plantilla | 106 |
| Jugadores únicos detectados | 939 |
| Registros extraídos de BDFutbol | 939 |
| Jugadores incluidos en el juego | 877 |
| Verificación completa | 877 |
| Verificación parcial | 0 |
| Descartados sin datos por club | 0 |
| Descartados sin partidos | 62 |
| Goles totales agregados | 5351 |
| Partidos totales agregados | 47301 |

## Criterio de inclusión

Un jugador entra en `data/players.json` si BDFutbol registra al menos un partido
oficial con el primer equipo del Real Sporting. Los valores ausentes se guardan
como `null`; **nunca se rellenan con cero**. Cada métrica del juego filtra a los
jugadores que tienen un valor válido para esa métrica.

- `verified`: partidos, goles y temporadas presentes.
- `partial`: al menos partidos presente, pero falta goles o temporadas.

## Jugadores con verificación parcial

| ID | Nombre | Partidos | Goles | Temporadas |
|---|---|---:|---:|---:|
| — | — | — | — | — |

## Jugadores descartados sin datos por club

| ID | Nombre | Motivo |
|---|---|---|
| — | — | — |

## Jugadores descartados sin partidos oficiales

| ID | Nombre | Partidos |
|---|---|---:|
| 3074 | Ballesteros José Luis Ballesteros Arienza | 0 |
| 3086 | Ferrer Jorge Omar Ferrer | 0 |
| 4598 | Novo José Antonio Novo Guardado | 0 |
| 6171 | Sergio Prendes Sergio Fernández Prendes | 0 |
| 7107 | Roca Vicente Javier Roca Forés | 0 |
| 8382 | Luquin José Lucrecio Luquin Sagasti | 0 |
| 8803 | Esperante Guillermo Valentín Esperante Iglesias | 0 |
| 8856 | Prieto Manuel Arturo Prieto Pérez | 0 |
| 8871 | Del Riego Rafael Juan del Riego Villaverde | 0 |
| 9124 | Lito Manuel Montilla Díaz | 0 |
| 9205 | Passaggio Darío Rodolfo Passaggio | 0 |
| 9481 | Parcet Juan Parcet Poblet | 0 |
| 10682 | Domínguez Jorge Domínguez Rodríguez | 0 |
| 11357 | Ardura Gonzalo Ardura González | 0 |
| 11553 | Sión II José María Sión Mortera | 0 |
| 12081 | Lacrampe Óscar Alberto Lacrampe Bonilla | 0 |
| 12263 | Bernal Andrés Bernal Arranz | 0 |
| 13207 | Colás Nicolás Argüelles Aller | 0 |
| 16160 | Chalo Gonzalo González de Córdoba González | 0 |
| 16641 | Morado José Morado Bernardo | 0 |
| 21003 | Víctor Ruiz Víctor José Ruiz Ramos | 0 |
| 21080 | Aizpiri Ismael Aizpiri Lérida | 0 |
| 21259 | Javi Benítez Ángel Javier Velasco Benítez | 0 |
| 22718 | Borja Montes Borja Montes Jaular | 0 |
| 23597 | Castro Óscar Castro Dorta | 0 |
| 25748 | Bloch Florentin Lucien Jean Bloch | 0 |
| 26831 | David Fernández David Fernández Fernández | 0 |
| 27647 | Tomás Fuentes Tomás Valentín Fuentes Alonso | 0 |
| 28403 | Lucas Suárez Lucas Suárez Estrada | 0 |
| 28584 | Elicio Elicio Morales Baute | 0 |
| 28973 | Díez Pablo Díez Coro | 0 |
| 40544 | Somolinos Fernando Somolinos Bravo | 0 |
| 43019 | Boza Diego Boza Fernández | 0 |
| 48807 | Henriksson Elmo Henriksson | 0 |
| 100249 | Alain Alain Álvarez Menéndez | 0 |
| 100270 | Sergio Sánchez Sergio Sánchez Izquierdo | 0 |
| 100297 | Guille Guillermo Pérez Moreno | 0 |
| 101876 | Qasmi Yacine Qasmi | 0 |
| 101879 | Guille Donoso Guillermo Donoso Alonso | 0 |
| 103133 | Pernas Marco Antonio Pernas Méndez | 0 |
| 104057 | Dani Paul Daniel Paul Dalton Casais | 0 |
| 104062 | Mario Fernández Mario Fernández Rodríguez | 0 |
| 104093 | Juan Carlos Juan Carlos Pérez Fernández | 0 |
| 104287 | Rojo Paulino Rojo Martínez | 0 |
| 107808 | Donate Hugo Donate González | 0 |
| 110143 | Damián Damián Cáceres Rodríguez | 0 |
| 111332 | Mancha Joshua Dalai Mancha García | 0 |
| 200165 | Salva Salvador Álvarez Gutiérrez | 0 |
| 201101 | Alberto Alberto González Marín | 0 |
| 201105 | Dennis Dennis Díaz Fernández | 0 |
| 201346 | David Durán David Durán Hernanz | 0 |
| 204295 | Acerete Cristian Acerete Pañeda | 0 |
| 210220 | Gerard Moreno Gerard Moreno García | 0 |
| 210796 | Iglesias Guillermo Iglesias Marín | 0 |
| 301444 | Ricardo Ricardo Pérez Baldó | 0 |
| 301495 | Alejandro Alejandro Méndez Fernández | 0 |
| 303279 | Rogelio Rogelio Rionda García | 0 |
| 304046 | Izquierdo Javier Izquierdo Cuervo | 0 |
| 403682 | Jordá Pedro José Jordá Carreres | 0 |
| 712735 | Quintana Aarón Quintana Francisco | 0 |
| 1000583 | Alfredo Alfredo Álvarez Fernández | 0 |
| 1096068 | Mario Mario Ordóñez Álvarez | 0 |

> Los jugadores sin partidos oficiales (por ejemplo, convocados que no llegaron a
> debutar) no se incluyen porque no aportan una cifra jugable. Se listan aquí
> para que la exclusión sea auditable; no se rellenan con datos inventados.
