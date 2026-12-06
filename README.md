# Charca Brava

Un juego de defensa con dos ranas, espadas, seis oleadas, mejoras y el jefe final Don Zumbón. Funciona con controles táctiles o teclado y guarda récords y medallas en el navegador.

## Novedades (versión 5): gráficos

- **Escenario vivo**: lluvia desde la oleada 4, tormenta con relámpagos y truenos en la oleada 6 y en el duelo, color de ambiente que oscurece oleada a oleada, destellos en el agua, reflejo de la luna, niebla que se desplaza, luciérnagas con brillo y peces que cruzan bajo la superficie.
- **Combate con más impacto**: tajos en media luna que barren de arriba abajo, estela de las ranas al atacar, estrellas de impacto, chispas, una breve pausa de golpe en los perfectos, zoom de cámara y bichos que caen al agua con salpicadura.
- **Bichos y jefe**: reflejo en el agua, aparición suave, diana giratoria al estar a tiro, destello blanco al recibir golpes, líneas de velocidad en las avispas, aura de Don Zumbón, imágenes fantasma al embestir y tono rojo cuando se enfada.
- **Supercroac** con onda expansiva, ondas en el agua y un único total de puntos; **victoria** con explosión y confeti.
- **Avisos visuales**: brillo en el borde por donde llega el peligro y latido rojo con una sola vida.
- **Interfaz animada**: título flotante con brillo, marcador que salta, corazones que se rompen o reaparecen, barra de energía con reflejo, barra del jefe con rastro del daño, carteles y mejoras que entran con impulso, estrellas y puntuación final que cuentan hacia arriba.
- Con **«Reducir movimiento»** activado no hay sacudidas, zoom ni animaciones de interfaz, y los destellos se atenúan.
- Más fluido que antes: el fondo se dibuja una sola vez y los brillos usan texturas precalculadas en lugar de sombras difuminadas, que son lentas en Safari.

## Novedades (versión 4)

- **Tres dificultades** en el menú: *Tranquila* (6 vidas, bichos más lentos, puntos ×0,8), *Brava* (la de siempre) y *Legendaria* (4 vidas, bichos más rápidos, puntos ×1,35). La elección se recuerda.
- **Segunda fase del jefe**: con media vida, Don Zumbón se enfada, acorta sus avisos y llama más mosquitos.
- **Precisión** y dificultad en la pantalla de resultados.
- **Sin conexión**: tras abrirlo una vez por HTTPS, el juego vuelve a cargar aunque no haya red (también desde el acceso de la pantalla de inicio del iPhone).
- Respeta la opción del sistema **«Reducir movimiento»**: sin sacudidas de pantalla.
- Pruebas automáticas de las reglas: `node --test tests/core.test.mjs` (Node 20 o superior).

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

Sigue siendo un juego web: el acceso no lo convierte en una aplicación nativa. La primera vez necesita conexión; después, el *service worker* (`sw.js`) guarda una copia y el juego abre también sin red. Con conexión siempre se descarga la versión más reciente. Los récords y medallas pertenecen al navegador en el que juegas y no se sincronizan entre dispositivos.

## Archivos

- `index.html`: interfaz y entrada del juego.
- `style.css`: diseño adaptable a móvil y ordenador.
- `game.mjs`: controles, sonido y coordinación de la pantalla.
- `core.mjs`: reglas, oleadas, mejoras y jefe final.
- `frog-animation.mjs` y `combat-visuals.mjs`: animaciones y dibujo de personajes.
- `fx.mjs`: efectos (partículas, tajos, impactos, ondas, textos flotantes y destellos).
- `ambient.mjs`: escenario vivo (agua, luna, niebla, peces, luciérnagas, lluvia y tormenta).
- `profile.mjs`: récords y medallas locales.
- `sw.js`: copia del juego para jugar sin conexión.
- `tests/core.test.mjs`: pruebas de las reglas con `node --test`.
- `manifest.webmanifest`: nombre, icono y configuración del acceso web.
- `assets/`: imágenes del juego (`frogs-clang.png`, `frogs-surprise.png`, `frogs-wink.png` y `hero.webp` no se usan ahora mismo; se conservan como material extra).
- `.nojekyll` y `.gitignore`: configuración básica del repositorio.
