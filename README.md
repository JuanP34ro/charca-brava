# Charca Brava

Un juego de defensa con dos ranas, espadas, seis oleadas, mejoras y el jefe final Don Zumbón. Funciona con controles táctiles o teclado y guarda récords y medallas en el navegador.

Es un proyecto estático: HTML, CSS, módulos JavaScript e imágenes. No necesita instalar dependencias, compilar ni disponer de un servidor propio.

## Probarlo en el ordenador

Abre una terminal en esta carpeta y ejecuta:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Después abre **http://127.0.0.1:8000/** en el navegador. Detén el servidor con `Ctrl+C`.

El juego debe servirse por **HTTP o HTTPS**. Abrir `index.html` con doble clic mediante `file://` puede impedir que se carguen los módulos JavaScript.

## Publicarlo con GitHub Pages

Con **GitHub Free**, utiliza un **repositorio público** para publicar con GitHub Pages.

1. Crea un repositorio en GitHub. Nombre recomendado: **charca-brava**.
2. Sube el contenido de esta carpeta a la rama **main**. `index.html`, los módulos y `assets/` deben quedar en la raíz del repositorio; no subas únicamente el ZIP.
3. Entra en **Settings → Pages**.
4. En **Build and deployment**, elige **Deploy from a branch**.
5. Selecciona la rama **main** y la carpeta **/(root)**; guarda con **Save**.
6. Cuando termine la publicación, abre la dirección que GitHub muestre en esa misma pantalla.

Documentación oficial: [Configurar la fuente de publicación de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

El archivo `.nojekyll` permite publicar estos archivos estáticos directamente. Todas las rutas del juego son relativas, también cuando se aloja en una subcarpeta de GitHub Pages.

## Usarlo en iPhone

Abre la dirección publicada en **Safari**. Para crear un acceso en la pantalla de inicio, pulsa **Compartir → Añadir a la pantalla de inicio**.

Sigue siendo un juego web: el acceso no lo convierte en una aplicación nativa. No incluye un modo sin conexión; necesita acceso a la página para cargar. Los récords y medallas pertenecen al navegador en el que juegas y no se sincronizan entre dispositivos.

## Archivos

- `index.html`: interfaz y entrada del juego.
- `style.css`: diseño adaptable a móvil y ordenador.
- `game.mjs`: controles, sonido y coordinación de la pantalla.
- `core.mjs`: reglas, oleadas, mejoras y jefe final.
- `frog-animation.mjs` y `combat-visuals.mjs`: animaciones y dibujo de personajes.
- `profile.mjs`: récords y medallas locales.
- `manifest.webmanifest`: nombre, icono y configuración del acceso web.
- `assets/`: todas las imágenes utilizadas por el juego.
- `.nojekyll` y `.gitignore`: configuración básica del repositorio.
