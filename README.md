# Charca Brava

Un juego de defensa con dos ranas, espadas, seis oleadas, mejoras y el jefe final Don Zumbón. Funciona con controles táctiles o teclado y guarda récords y medallas en el navegador.

## Parte 2 · La Canción de la Charca

La historia sigue después del Eclipse en una **aventura de acción vista desde arriba**. Arriba de la aventura, «← Parte 1» vuelve aquí.

**De momento está oculta.** El clásico no la enlaza: ni en el menú ni en la tarjeta de victoria del Eclipse. Solo se llega abriendo `aventura/` directamente (sirve para probarla en el móvil), y la página pide a los buscadores que no la indexen. Ojo: no es privada. Quien tenga la dirección puede abrirla, y el código está en este repositorio público. Para volver a enseñarla, basta con deshacer el commit «Parte 2 oculta de momento» (`git revert`): vuelven los dos enlaces de `index.html` («PARTE 2 · La Canción de la Charca» debajo de JUGAR y «SEGUIR LA HISTORIA →» al ganar). Su estilo sigue en `style.css`.

Se llama «Parte 2» y no «Capítulo 2» porque la propia aventura ya se divide en capítulos: la primera sección es el «Capítulo I · El molino que no canta».

- **Dónde está.** Todo vive en `aventura/` y no comparte código con el clásico. Los dibujos que toma prestados de los pilotos están en `aventura/a/`.
- **Partida aparte.** La aventura guarda su partida en `localStorage` con su propia clave (`charca-aventura-pro:v1`) y su registro de pruebas en `charca-aventura-pro:registro`. No toca los récords ni las medallas del clásico, ni al revés. El registro de pruebas se queda en el dispositivo y no se envía.
- **Sin conexión, no.** El *service worker* del clásico no guarda la carpeta `aventura/` (unos 12 MB), así que la Parte 2 necesita red para abrirse.
- **Probarla.** Sirve la raíz con `python3 -m http.server 8000 --bind 127.0.0.1` y abre http://127.0.0.1:8000/aventura/. `node --test tests/*.mjs` pasa también las pruebas de la aventura (`tests/aventura-*.test.mjs`).
- **Documentación.** Cómo se juega, los controles, las ayudas de control y los ficheros: `docs/aventura/README.md`. La historia: `docs/aventura/HISTORIA.md`. Los diálogos: `docs/aventura/DIALOGOS.md`. Qué falta: `docs/aventura/PLAN-AVENTURA.md`. Cómo hacer pruebas con gente: `docs/aventura/PRUEBAS-CON-GENTE.md`. Los dibujos y sus prompts: `docs/aventura/DIBUJOS-*.md`.
- **Música.** `python3 tools/componer_aventura.py` vuelve a componer las pistas de `aventura/audio/` con los mismos instrumentos que el clásico (partituras en `tools/musica/aventura.py`).

La aventura se desarrolló primero en el repositorio privado `charca-brava-aventura` (rama `aventura-pro`). A partir de ahora se trabaja aquí.

## Duelo de Don Zumbón

Esta rama contiene la versión revisada de Charca Brava: seis oleadas, primer duelo, transformación de Solar y Lunar y batalla del Eclipse.

- En el primer duelo, el ataque cuenta cuando la hoja llega al caparazón.
- En el picado, toca **Solar** al destello dorado. Para devolver la onda, toca **ambas espadas**, una tras otra.
- Si pierdes en el Eclipse, puedes reintentar sin repetir la escena.
- El audio del juego está preparado para iPhone. Usa el botón del altavoz para activarlo y probarlo.

Para jugar desde el código, sirve la raíz con `python3 -m http.server 8000` y abre `http://localhost:8000`. Añade `?prueba=final` para activar una prueba del combate final que no guarda récords ni medallas. Para verificar el código: `node --test tests/*.mjs`.

## Novedades: banda sonora de cuento

Música nueva para todo el juego, a juego con el dibujo pintado: una orquesta pequeña de cuento (arpa, celesta, flauta, marimba, cuerdas, metales, coro y tambores). Es una composición original, con los instrumentos sintetizados por el propio proyecto, sin muestras grabadas ni música de terceros. Solo cambia el sonido: las reglas, los tiempos y las pruebas del combate siguen igual.

- **Dos temas de las ranas, en Re menor.** El tema A es una giga en 6/8 que baja por la cadencia andaluza. El tema B es más largo y abierto.
- **Motivo de Don Zumbón:** Re–Mi♭–Re–Do♯, en trombón y tuba. Su «zumbido» son violines en trino rapidísimo a medio tono.
- **Qué suena en cada momento** (`soundtrack.mjs`):

| Momento | Pista | Cómo es |
|---|---|---|
| Menú | `menu` | Noche en la charca: celesta, flauta, grillos y una rana (güiro). Arranca con el primer toque. |
| Oleadas 1 y 2 | `oleadas-1` | La marimba canta el tema A; después la flauta, y la marimba contesta. |
| Oleadas 3 y 4 | `oleadas-2` | El tema B en cuerdas y flauta; después el tema A con toda la orquesta. |
| Oleadas 5 y 6 | `oleadas-3` | Un tono más arriba, con tambores grandes. Al final asoma el motivo de Don Zumbón. |
| Entra el jefe | `jefe-entrada` | Tambores, redobles, metales graves y el zumbido que crece. |
| Duelo | `jefe` / `jefe-furia` | Marcha del villano; enfadado, más rápida y con más zumbido. |
| Renace (Eclipse) | `eclipse-renace` | Va con cada momento de la escena: gong, coro y metales. |
| Eclipse | `eclipse` | Batalla final en 6/8: primero manda el villano; después las ranas contestan con su tema. |
| Victoria | `victoria` | Fanfarria de unos 3 s antes del epílogo. |
| Epílogo | `epilogo` | En Re mayor: amanecer, el tema de las ranas en fiesta, el trombón llora cuando se va Don Zumbón y el tema entero al final. El último acorde sigue sonando sobre la tarjeta de puntos. |
| Derrota | `derrota` | El motivo de Don Zumbón, burlón, y un acorde que se cae. |

- **Al compás del juego:** cada pista de oleadas dura exactamente dos oleadas (24 s), así que la música cambia cuando cambia el acto.
- **Pausa:** la música se para y, al volver, sigue donde iba. La escena del Eclipse, la victoria, el epílogo y la derrota suenan una vez. Los demás momentos se repiten sin costura.
- **iPhone:** las pistas suenan con el reproductor nativo de Safari, como la música de antes. En ordenador suenan con Web Audio y fundidos de 0,35 s. Si un navegador no puede leer las pistas, vuelve a la música generada en directo de antes.
- **Peso:** las 12 pistas ocupan unos 2,3 MB en AAC a 96 kbit/s. Antes eran unos 0,9 MB. El *service worker* las descarga la primera vez para poder jugar sin conexión.
- **Rehacerlas** (solo para desarrollo, necesita numpy, scipy y ffmpeg): `python3 tools/componer_musica.py` graba todas las pistas en `assets/audio/`, o solo las que se nombren. Los instrumentos están en `tools/musica/sintes.py`, la mezcla en `mezcla.py` y las partituras en `canciones.py`. Siempre sale lo mismo. Si cambias una pista, sube la versión `charca-brava-…` de `sw.js`.
- Lo comprueba `tests/musica.test.mjs`: que estén todas, que los bucles cierren justos, que cada escena tenga su pista y que las pistas que suenan una vez no se repitan.
- Versiones: `game.mjs?v=duelo-13`, `style.css?v=duelo-7`, `film.mjs?v=cine-2`, y `music.mjs` y `phone-audio.mjs` con `?v=banda-1`.

## Novedades: epílogo y Don Zumbón con cara

Solo presentación: las reglas, los tiempos y las pruebas del combate no cambian.

- **Sin prólogo, por ahora:** JUGAR va directo a la partida y el menú ya no tiene «Historia». La historia del principio se rehará más adelante. Sus dos viñetas (`assets/cine-1-zumbon-llega.webp` y `assets/cine-2-ranas.webp`) siguen en el repositorio, pero el juego no las descarga. La versión anterior del prólogo está en el historial de git, y su música en `prologo()` de `tools/musica/canciones.py`.
- **Epílogo** (`film.mjs`): al vencer al Eclipse, cuando la corona ya está en su sitio, llega el final antes de la tarjeta de puntos.
  1. Amanece en la charca.
  2. Las ranas llevan a hombros a Solar y Lunar, que alzan la corona.
  3. Don Zumbón, pequeño, sin corona y empapado, se queda sin merienda.
  4. «FIN · Gracias por jugar».
- **Cómo se ven:** son viñetas pintadas con movimiento de cámara, rótulos de cine, franjas negras y luciérnagas, pétalos o rayos de sol encima. Al empezar y al acabar se funden con la charca viva del juego.
- **Saltar:** con «Saltar ›» o un toque en cualquier sitio (también Intro, Espacio o Escape). Los toques del primer medio segundo no cuentan, para no saltarlo sin querer.
- **Carga:** las viñetas del epílogo (unos 460 KB) se descargan al terminar la pantalla de carga, sin hacerla más lenta. Si una no ha llegado, se ve la charca viva con su rótulo.
- **Reducir movimiento:** las viñetas se ven quietas, sin luciérnagas, pétalos ni rayos.
- Lo comprueba `tests/cinematicas.test.mjs`.
- **Don Zumbón con cara** (tercera tanda y opcional 5 de `docs/DIBUJOS.md`, preparados con `tools/montar_zumbon.py`):
  - **Golpeado:** tras cada onda devuelta o picado frenado, pone cara de dolor, con la grieta dorada en el pecho, y sigue aleteando.
  - **Derrotado:** en el golpe final cae con los ojos en espiral y la lengua fuera. La corona sigue en su cabeza, torcida y temblando, hasta que estalla y sale volando hacia Solar y Lunar.
  - **Renace:** en la historia, al convertirse en Forma Eclipse, sale rugiendo con los brazos abiertos.
  - Los tres van a la misma escala que su dibujo de siempre, para que no cambie de tamaño. Si un dibujo no carga, se usa el de antes.
  - Lo comprueba `tests/zumbon-poses.test.mjs`.
- Versiones: los módulos del duelo pasan a `?v=duelo-11`, la hoja de estilos a `?v=duelo-6`, las viñetas y `film.mjs` llevan `?v=cine-1` y los dibujos de Don Zumbón `?v=zumbon-1`.

## Novedades: una charca más viva

Solo presentación: las reglas, los tiempos y dónde golpean las espadas no cambian.

- **Victoria final con Solar y Lunar** (`victory-card.mjs`): al vencer el Eclipse, la tarjeta de resultado muestra a las dos con las armas en alto, la corona entre ellas, el sol con rayos que giran y confeti dorado. Las estrellas del rango destellan al aparecer y la tarjeta se compacta para caber entera en 320×568 y en Safari con las barras visibles.
- **Ranas expresivas en las oleadas**: se inclinan hacia el bicho que llega por su lado y se tensan cuando está a tiro; con cada racha de 10 saltan de alegría (Lunar un instante después) y, si las pican, se tambalean un poco. Lo comprueba `tests/ranas-vivas.test.mjs`.
- **Menú vivo** (`menu-scene.mjs`): una luna detrás del título que, de vez en cuando, cruza la silueta de Don Zumbón (se para un momento delante, con los ojos encendidos, y se va). Un brillo recorre la espada de Solar y luego la de Lunar. Al pulsar JUGAR, las ranas saltan, la cámara se zambulle en la charca con un chapuzón y caen en el nenúfar. La partida empieza en el mismo instante que antes y el sonido se activa con el mismo toque. Lo comprueba `tests/menu-vivo.test.mjs`.
- **Más vida en la charca** (`ambient.mjs`): libélulas que cruzan a tirones por el fondo (pequeñas y de color agua, para no confundirlas con los bichos; con lluvia no salen) y, de vez en cuando, un pez que salta con su salpicadura. En el menú salta a los lados, lejos de los textos.
- Con «Reducir movimiento» la luna queda quieta, los juncos no se mecen y no hay vuelo, brillos, saltos de pez, libélulas ni zambullida.
- **Escenario pintado** (cuarta tanda de `docs/DIBUJOS.md`, preparada con `tools/montar_ambiente.py`):
  - La luna llena del menú, y el sol y la luna creciente de la historia del Eclipse y del amanecer, son dibujos pintados.
  - Juncos y hojas en primer plano en las esquinas de abajo, por detrás de los botones, que se mecen con el viento.
  - Flores de loto alrededor del nenúfar: se abren con las oleadas, se cierran con la lluvia y la tormenta, y vuelven a abrirse al amanecer tras vencer. Lo comprueba `tests/ambiente.test.mjs`.

## Novedades: Don Zumbón épico

Solo presentación: las reglas, los tiempos y las pruebas del duelo no cambian.

- **Primer duelo** (`duel-fx.mjs`): Don Zumbón se agacha y se echa atrás antes de embestir, con los ojos y el cuerno encendidos. Al embestir deja una estela de siluetas, líneas de velocidad y agua levantada. Choca contra la espada con un destello, y la hoja rechina contra la armadura mientras empuja. Cada golpe lo hace retroceder con un muelle: destello blanco, chispas y escamas de caparazón. Al bloquearlo se marea con estrellas, y en la fase 2 ruge, echa vapor y se tiñe de rojo. El último golpe estalla en luz antes de la transformación.
- **Eclipse** (`boss-fx.mjs`): el cielo tiene un eclipse con corona, rayos de luz y reflejo en el agua. Hay cámara dinámica (anticipación, golpe y temblor), luz de contorno, alas con estela y destellos en el cuerno. Las ondas reúnen energía antes de salir. Los contraataques muestran tajos en cruz, chispas y escombros, y los fallos, salpicaduras. La escena de la transformación tiene rótulos de cine («FORMA ECLIPSE», «SOLAR Y LUNAR») y columnas de luz.
- **Golpe final**: cámara lenta solo cuando ya no hay nada que pulsar. Don Zumbón brilla, estalla en luz, cae al agua y la corona vuela hasta Solar y Lunar mientras amanece. Con el estallido, las dos alzan las armas al cielo y dan un saltito de victoria (dibujos propios).
- **Panel del Eclipse abajo (en vertical)**: el panel de Don Zumbón (vida, aviso y barra de tiempo) va justo encima de los botones, donde miras para bloquear. Así Don Zumbón se ve entero arriba, con el cuerno y la corona, también en móviles bajos como 320×568 o Safari con las barras visibles. En horizontal sigue a la derecha. La cámara usa el marcador de arriba y el panel de abajo como límites.
- **Reflejo en el agua más natural**: bajo el nenúfar, el eclipse (y el sol del final) se reflejan como destellos sueltos que se mecen con las ondas, en vez de rayas iguales apiladas.
- **Cuando fallas en el Eclipse**: en cuanto las alcanza la onda, o cae el cuerno del picado, Solar y Lunar retroceden con su dibujo de «golpeadas» y luego vuelven a la guardia. Lo comprueba `tests/golpe-y-victoria.test.mjs`.
- Con «Reducir movimiento» activado no hay temblores, retrocesos ni estelas, y los destellos son suaves.
- **Colocación en Safari (iPhone):** Safari deja unos 660-750 px de alto, así que el duelo usa allí el HUD compacto. Don Zumbón queda siempre entero en pantalla y por debajo de su panel, y salta en arco sobre la espada en vez de quedarse encima de la rana. En el Eclipse, el zoom nunca recorta las alas.
- **Las ranas atacan a Don Zumbón:** en el Eclipse, Solar y Lunar ya no se lanzan estocadas de lado la una a la otra. Sus dibujos (`solar-poses-up.webp` y `lunar-poses-up.webp`: guardia, preparación, estocada, recuperación, golpeada y victoria) miran y apuntan hacia arriba, a Don Zumbón; en «¡Espadas cruzadas!» las dos estocadas suben y se cruzan por encima de sus cabezas. La esfera de energía baja hasta ese cruce y sale devuelta hacia el jefe. El primer espadazo lanza su hilo de luz hacia la esfera, y Solar recibe el picado con la espada hacia arriba. Lo comprueba `tests/apuntan-al-jefe.test.mjs`.
- **La historia de la transformación:** tras «¡VICTORIA!», la corona sigue brillando y Don Zumbón renace en Forma Eclipse. Las ranas se asustan y la onda del eclipse las derriba: quedan tumbadas de espaldas y a oscuras, y Don Zumbón se funde en la noche («TODO PARECE PERDIDO…»). Entonces el sol y la luna salen del eclipse («PERO EL UNIVERSO NO LAS ABANDONA»): las ranas se ponen de rodillas, apoyadas en la espada, y miran la luz. El sol y la luna lanzan un rayo a cada una, la luz las eleva, teñidas de oro y de azul, y se transforman en Solar y Lunar. Cada momento tiene su dibujo (`frog-fallen.webp`, `frog-kneel.webp` y `frog-ascend.webp`). Los rótulos se encogen para caber en pantallas estrechas. Lo comprueba `tests/historia-eclipse.test.mjs`. Los dibujos, sus prompts y cómo se montan están en `docs/DIBUJOS.md` (`python3 tools/montar_poses.py CARPETA`).
- Los módulos que cambian llevan versión en todos los `import` (`?v=duelo-11` los del duelo, `?v=vivo-…` el menú, el escenario y las ranas; los dibujos del escenario, `?v=amb-1`), la hoja de estilos (`?v=duelo-6`) y las tiras de poses (`?v=poses-6`) también, para que Safari no mezcle archivos viejos y nuevos tras una actualización.
- **Rendimiento en iPhone**: sin `shadowBlur` ni filtros. Las siluetas y contornos se calculan una sola vez a baja resolución, y la viñeta de los duelos es una capa CSS que compone la GPU.

## Novedades (versión 6): espectáculo

- **Entrada de cine de Don Zumbón**: franjas de cine, la interfaz se aparta, la cámara se acerca, cae un relámpago y el jefe se desploma desde el cielo con onda expansiva antes de que empiece el duelo. Durante la entrada no puede atacar ni recibir golpes, y el reloj del duelo no corre.
- **Música propia generada en directo** (Web Audio, sin archivos): crece con la partida (la oleada 1 solo tiene bombo y arpegio; luego entran melodía, platillos, caja y un bajo más movido), tema de tambores para la entrada del jefe y tema del duelo, más rápido cuando se enfada. *(Ahora la sustituye la banda sonora de cuento. Solo suena si el navegador no puede leer sus pistas.)*
- **Avisos que no se pisan**: los mensajes esperan su turno en una cola, el cartel de capítulo aparta al aviso que hubiera y los textos flotantes se apartan unos de otros y no se esconden bajo el panel del jefe.
- **Pantalla de carga** con las ranas, barra de progreso y frases mientras se preparan los dibujos (y entrada al juego con un fundido en iris).
- **Todos los dibujos en uso**: ranas en guardia en la pausa, ranas brindando o asustadas en el resultado según ganes o pierdas, guiño en las medallas y portada en la ayuda y la pantalla de carga.
- **Icono nuevo con fondo** para la pantalla de inicio del iPhone y Android (normal y adaptable) y favicon. Se generan con `python3 tools/make_icons.py` (necesita Pillow).
- **Tutorial con una mano** que señala el botón correcto en la primera partida y el supercroac la primera vez que se carga.
- **Más detalles de juego**: cámara lenta al ganar, «RACHA ROTA» al perder una racha larga, ranas que se asustan cuando cae el jefe, impacto al recibir daño y destello en las ranas al evolucionar o elegir una mejora.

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

Sigue siendo un juego web: el acceso no lo convierte en una aplicación nativa. La primera vez necesita conexión; después, el *service worker* (`sw.js`) guarda una copia y el juego abre también sin red (la Parte 2 no: necesita conexión). Con conexión siempre se descarga la versión más reciente. Los récords y medallas pertenecen al navegador en el que juegas y no se sincronizan entre dispositivos.

## Archivos

- `index.html`: interfaz y entrada del juego.
- `style.css`: diseño adaptable a móvil y ordenador.
- `game.mjs`: controles, sonido y coordinación de la pantalla.
- `core.mjs`: reglas, oleadas, mejoras y jefe final.
- `frog-animation.mjs` y `combat-visuals.mjs`: animaciones y dibujo de personajes.
- `duel-fx.mjs` y `boss-fx.mjs`: dirección visual del primer duelo y del Eclipse (cámara, poses, luces y partículas).
- `fx.mjs`: efectos (partículas, tajos, impactos, ondas, textos flotantes y destellos).
- `ambient.mjs`: escenario vivo (agua, luna, niebla, peces que nadan y saltan, luciérnagas, libélulas, flores de loto, juncos en primer plano, lluvia y tormenta).
- `menu-scene.mjs`: menú vivo (luna, vuelo de Don Zumbón, brillo de las espadas y zambullida al pulsar JUGAR).
- `victory-card.mjs`: escena de Solar y Lunar en la tarjeta de victoria del Eclipse.
- `film.mjs`: epílogo (viñetas, cámara, rótulos y luz).
- `soundtrack.mjs`: qué pista de la banda sonora suena en cada momento.
- `music.mjs`: reproduce la banda sonora en ordenador (Web Audio). Conserva la música generada en directo de antes como reserva.
- `phone-audio.mjs`: sonido en iPhone (reproductor nativo para la música, efectos precargados).
- `assets/audio/`: banda sonora (`menu.m4a`, `prologo.m4a`, `oleadas-1.m4a`…) y efectos (`fx-*.m4a`).
- `profile.mjs`: récords y medallas locales.
- `sw.js`: copia del juego para jugar sin conexión.
- `tests/core.test.mjs`: pruebas de las reglas con `node --test`.
- `manifest.webmanifest`: nombre, icono y configuración del acceso web.
- `assets/`: imágenes del juego; `assets/icons/` contiene los iconos.
- `tools/make_icons.py`: genera los iconos a partir de `pond.webp` y `frogs-clang.png`.
- `tools/montar_poses.py`, `tools/montar_ambiente.py`, `tools/montar_zumbon.py` y `tools/montar_cine.py`: preparan los dibujos de las poses, del escenario, de Don Zumbón y de las viñetas (ver `docs/DIBUJOS.md`).
- `tools/componer_musica.py` y `tools/musica/`: componen y graban la banda sonora (ver «Banda sonora de cuento»).
- `aventura/`: la Parte 2, «La Canción de la Charca» (ver arriba y `docs/aventura/README.md`).
- `tests/aventura-*.test.mjs`: pruebas de la Parte 2.
- `tools/componer_aventura.py` y `tools/musica/aventura.py`: componen la música de la Parte 2.
- `docs/aventura/`: historia, diálogos, plan, pruebas con gente y prompts de los dibujos de la Parte 2.
- `.nojekyll` y `.gitignore`: configuración básica del repositorio.
