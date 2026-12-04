# Leyendas de EL MOLINÓN ⚽

Un pequeño juego hecho por un sportinguista y dedicado al Real Sporting de Gijón.

La idea es sencilla: aparecen dos jugadores que han vestido la camiseta rojiblanca y tienes que decidir quién tiene mejores números en el Sporting. Puede tocarte comparar goles, partidos disputados o temporadas en el primer equipo.

Parece fácil, ¿verdad? Vamos a comprobar cuánto sabes de la historia del Sporting.

## Cómo se juega

1. Elige qué quieres comparar: goles, partidos o temporadas.
2. Aparecerá un futbolista con su estadística y otro con la cifra oculta.
3. Decide si el siguiente jugador tiene una cifra mayor o menor.
4. Si aciertas, sumas un punto y continúa el reto.
5. Si fallas, termina la partida.
6. Si ambos tienen la misma cifra, no pierdes la racha y pasas a la siguiente ronda.

El objetivo es conseguir la mayor racha de aciertos posible.

Las parejas de jugadores no se repiten mientras queden combinaciones disponibles.

## Sobre los datos

Uno de los objetivos del proyecto es reunir estadísticas de futbolistas que han pasado por el primer equipo del Sporting, desde la actualidad hasta las temporadas históricas más antiguas de las que disponemos de información.

Para construir la base de datos se utiliza BDFutbol como fuente principal. Los datos se procesan y se guardan en un archivo JSON que utiliza directamente la aplicación.

Se tienen en cuenta los partidos y goles oficiales con el primer equipo, incluyendo las competiciones contempladas por la fuente.

Los datos desconocidos se mantienen como tales: no se rellenan con ceros ni se inventan estadísticas para completar registros.

Si quieres conocer mejor cómo se han obtenido los datos, puedes consultar la documentación de [`DATA_SOURCES.md`](docs/DATA_SOURCES.md) y [`COVERAGE.md`](docs/COVERAGE.md).

## Características

- Tres estadísticas para poner a prueba tus conocimientos.
- Partidas infinitas con dificultad basada en tus propias rachas.
- Récord personal guardado en el navegador.
- Estadísticas de tus partidas.
- Interfaz adaptada a móviles y ordenadores.
- Navegación mediante teclado.
- Sin necesidad de registrarse.
- Sin servidores ni bases de datos externas.
- Los datos se cargan localmente desde un archivo JSON.

## Tecnologías

El proyecto está desarrollado con:

- HTML5 y CSS3.
- JavaScript Vanilla.
- Bootstrap 5.
- Python para la recopilación y preparación de estadísticas.
- JSON para almacenar los datos de los jugadores.
- LocalStorage para guardar el progreso.

No utiliza frameworks frontend ni necesita un backend para funcionar.

## Probarlo en local

Necesitas Python 3.11 o superior y Node.js 20 o superior.

Clona el repositorio y ejecuta:

```bash
python -m pip install -r requirements.txt
python -m http.server 8000
```

Abre en el navegador:

http://localhost:8000

También puedes utilizar `npx serve .` si prefieres servirlo con Node.

## Ejecutar los tests

Para comprobar el funcionamiento del proyecto:

```bash
# Tests de JavaScript
npm test

# Tests de Python
python -m unittest discover -s tests/python -v

# Validación de las estadísticas
python scripts/validate_dataset.py
```

## Actualizar los datos

La recopilación y preparación de estadísticas se realiza mediante scripts independientes de la aplicación.

Para reconstruir el conjunto de datos:

```bash
python scripts/collectors/bdfutbol.py --delay 0.6
python scripts/build_dataset.py
python scripts/validate_dataset.py
```

El resultado se guarda en `data/players.json`, que es el archivo utilizado por el juego.

## Publicación

La aplicación está preparada para funcionar como una web estática y puede alojarse gratuitamente en GitHub Pages.

No necesita ningún proceso de compilación ni configuración de servidor. Basta con publicar los archivos del repositorio.

## Un último apunte

Este es un proyecto personal, hecho como homenaje al Sporting y a todos los jugadores que han formado parte de su historia.

No es una aplicación oficial ni está afiliada al Real Sporting de Gijón.

**¡Puxa Sporting!** 🔴⚪

---

Código bajo licencia MIT. Los datos estadísticos y otros recursos mantienen las condiciones de sus respectivas fuentes.
