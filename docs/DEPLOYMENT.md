# Despliegue

## GitHub Pages (recomendado)

El proyecto es completamente estático y no necesita build.

1. Crea un repositorio y sube el contenido de esta carpeta (no la carpeta contenedora si no quieres una ruta extra):

   ```bash
   git init
   git add .
   git commit -m "Sporting Higher or Lower"
   git branch -M main
   git remote add origin https://github.com/USUARIO/REPO.git
   git push -u origin main
   ```

2. En el repositorio: **Settings → Pages**.
3. En *Build and deployment*:
   - **Source**: `Deploy from a branch`.
   - **Branch**: `main` y carpeta `/ (root)`.
4. Guarda. GitHub publicará en `https://USUARIO.github.io/REPO/`.

Comprobaciones:

- `.nojekyll` debe estar en la raíz para que GitHub Pages no procese ni ignore archivos.
- Abre la URL publicada y verifica que carga `data/players.json` (pestaña Network).
- Todas las rutas son relativas (`css/…`, `js/…`, `data/…`), así que funciona tanto en la raíz como en un subdirectorio.

### Actualizar datos

```bash
python scripts/collectors/bdfutbol.py
python scripts/build_dataset.py
python scripts/validate_dataset.py
npm test
git add data/players.json data/coverage.json docs/COVERAGE.md
git commit -m "Actualiza datos históricos"
git push
```

GitHub Pages puede tardar unos minutos y cachear `data/players.json`. La app pide el JSON con `cache: 'no-cache'`, pero la CDN de Pages puede mantenerlo unos minutos. Para forzar una actualización inmediata, cambia el nombre o añade un parámetro de versión en `js/app.js`.

## Otros alojamientos estáticos

Sirve la carpeta raíz tal cual:

- **Netlify / Vercel**: sin comando de build; directorio de publicación `.`.
- **Cloudflare Pages**: sin build; salida `.`.
- **Servidor propio**: Nginx/Apache apuntando al directorio. No requiere PHP, Python ni Node en producción.

Ejemplo con Python para una comprobación local:

```bash
python -m http.server 8000
```

## Qué se publica

Se versionan y despliegan:

- `index.html`, `css/`, `js/`, `assets/`.
- `data/players.json`, `data/coverage.json`.
- `docs/` (opcional, útil para GitHub).
- `.nojekyll`.

No se publica:

- `data/raw/` (caché HTML de BDFutbol, ignorada por Git).
- `tests/`, `scripts/` (pueden publicarse, pero no son necesarios para jugar).
- `node_modules/`, entornos virtuales.

## Comprobar el despliegue

1. La página de inicio muestra el número de futbolistas y la fecha de datos.
2. “Empezar a jugar” carga dos jugadores y responde a `↑` / `↓`.
3. Al recargar, “Continuar partida” aparece si dejaste una partida a medias.
4. Las estadísticas persisten tras cerrar y abrir el navegador.
5. En móvil, las tarjetas se apilan y los botones ocupan el ancho disponible.
6. Sin conexión, una partida ya cargada sigue funcionando (no hay peticiones posteriores).

## Limitaciones del alojamiento estático

- No hay ranking global ni cuentas: todo se guarda en el navegador.
- No se pueden ocultar las respuestas a nivel de servidor; el motor las oculta en la vista, pero el JSON es público (es un juego de conocimiento, no una competición con premios).
- Los cambios de datos requieren regenerar el JSON y volver a desplegar.
