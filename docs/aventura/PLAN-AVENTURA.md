# Plan de la aventura: de capítulo de muestra a juego completo

Ahora el Capítulo I dura unos 15 minutos: una zona, una mazmorra y un jefe. Un juego de aventuras de este género tiene además:
- un mundo que explorar;
- objetos que abren caminos nuevos;
- varias mazmorras;
- una aldea con personajes;
- un combate muy pulido.

Tomamos del género las mecánicas, no nada concreto de otro juego. Los nombres, los personajes, los dibujos, la música y los mapas son nuestros: ranas, charca y molino.

## Fases

### 1. Que se sienta bien al jugar — hecha

Va primero porque todo lo demás se apoya en esto.

- [x] Ataque cargado: tras un tajo, se mantiene ESPADA y, al soltar, la rana da un remolino que golpea alrededor.
- [x] Voltereta de Solar para esquivar: mientras rueda, nada la toca.
- [x] Enemigos que avisan antes de atacar: un destello y un «!»; el saltamontes, además, marca dónde caerá.
- [x] Al morir, la silueta blanca del enemigo se hincha y se deshace en humo y chispas.
- [x] Tres enemigos nuevos con comportamientos distintos:
  - **pez escupidor**: asoma, escupe barro y se hunde; el escudo le devuelve el barro;
  - **saltamontes**: se agacha, salta en arco y da un pisotón al caer;
  - **caracol acorazado**: la espada no le hace nada, deja babas que frenan y hay que darle la vuelta.
- [x] Transición entre zonas: un círculo que se cierra sobre la rana y se abre en la zona nueva.
- [x] Mando de consola: los mandos Bluetooth funcionan en el iPhone.
- [x] Los 37 dibujos de la fase 1 (`docs/aventura/DIBUJOS-FASE-1.md`): los enemigos nuevos, la voltereta, la carga y el remolino pintados.
- [x] Más fotogramas: andar en 4 pasos y el tajo en tres tiempos, al compás del golpe de verdad (`docs/aventura/SINCRONIA-POSES.md`). El remolino da a cada enemigo cuando la hoja pasa por él.
- [x] Control afinado antes de probar con gente: lo pulsado a destiempo no se pierde, puntería de la espada, empujar recto, marca de dónde caerá Lunar y botones con margen (README, «Ayudas de control»).
- [x] Ninguna pieza se pierde: el bloque o tronco encajado vuelve solo a su sitio, y los troncos no caen al agua ancha.
- [x] Registro de pruebas solo en el móvil, para aprender de quien juega (`docs/aventura/PRUEBAS-CON-GENTE.md`).
- [x] El zoom del navegador ya no deja los botones de acción fuera de la pantalla (README, «Zoom del navegador»). Probado en Chromium con el pellizco que permite Safari; falta en un iPhone.
- [ ] Probarlo en un iPhone de verdad, y con un mando de verdad.
- [ ] Primeras pruebas con gente: 3–5 personas que no conozcan el juego, sin ayudarles.

### Historia — empezada

La historia, «La Canción de la Charca», está en `docs/aventura/HISTORIA.md`: qué se cuenta, qué enseña (superación y trabajo en equipo) y qué jefe y objeto lleva cada capítulo. Las fases siguientes siguen esa lista.

- [x] Prólogo del Capítulo I, la Abuela Carpa y los diálogos con su lección.
- [x] Cinemáticas a pantalla completa sobre los fondos pintados (prólogo, título del capítulo, epílogo con gancho al Capítulo II) y La Canción de la Charca.
- [x] Cuaderno de la charca: 14 consejos que se ganan jugando.
- [x] Pantalla de caer que dice qué os ha pillado, cómo evitarlo y, desde el tercer intento, da más ayuda.
- [x] Los 9 dibujos de la historia (`docs/aventura/DIBUJOS-HISTORIA.md`): la Abuela Carpa (bajo el agua y asomada cuando habla), la piedra cantora y la callada, Pecas, Bruma, la Avispa arrepentida y las dos viñetas propias del prólogo y del epílogo. La Corona es la del clásico.
- [x] La pantalla final enseña las cuatro piedras cantoras: la del molino canta y las otras tres esperan.
- [x] Mitad y mitad, y todos aprenden (`docs/aventura/HISTORIA.md`):
  - **Solar y Lunar pesan lo mismo** en los acertijos, en el jefe, en las líneas y en los consejos.
  - **Contra la Avispa:** Lunar la marea saltándole encima cuando se clava, y Solar devolviéndole los aguijones.
  - **Cada personaje aprende algo:** Solar, Lunar, la Abuela Carpa, Pecas, Bruma y la Avispa.
  - **Las pruebas vigilan el reparto.**
- [x] Historia adulta y diálogos de cine (`docs/aventura/HISTORIA.md`, `docs/aventura/DIALOGOS.md`):
  - **Sin moralejas:** subtexto, una mentira y una herida por personaje, frases que vuelven con otro sentido y un final con coste. Las pruebas vigilan las moralejas.
  - **Conversaciones de cine:** franjas, zoom, cámara en quien habla, texto letra a letra con ritmo y efectos por personaje, voces de sílabas y silencios (algunos fijos).
  - **Frases sueltas mientras se juega**, que cambian cuando el personaje aprende.
  - **El cuaderno es un diario.**
- [x] Bustos en el diálogo: quien habla, grande e iluminado; quien escucha, enfrente y en penumbra. Cada línea tiene apuntada su cara (`retratos.mjs`).
- [x] Los 20 bustos con expresiones (`docs/aventura/DIBUJOS-RETRATOS.md`): pintados y conectados.
- [x] La vuelta al patio antes del epílogo (`HISTORIA.md`, «La vuelta al patio»): la rueda cruje y canta un poco desafinada, la madera tiembla en cada nota, el agua baja por el caz seco hasta la acequia y allí espera la Abuela Carpa. Sin dibujos nuevos: el caz, el agua y los arcos de la nota se pintan con código.
- [x] Más ritmo en el camino al molino: la acequia crecida (`HISTORIA.md`, «La orilla»). Desde la orilla se ve el molino con la rueda quieta al otro lado del agua (la cámara sube un poco para enseñarlo). Una mata de juncos tapa la salida y un hilo de agua se cuela entre ellos. Solo Lunar llega de un salto a la pasarela pegada a la mata; al cortarla, el agua se va y la orilla asoma. Entonces la acequia vuelve a ser estrecha y el tronco de Solar ya hace de puente. Nadie dice qué hacer, y no hay carteles ni dibujos nuevos: la mata espesa, el agua que baja y la orilla seca se pintan con código.
- [ ] Probar en un iPhone de verdad las voces, los silencios y la música callada.

### 2. Un mundo que explorar

- Pasar de una zona a un mapa de unas 6 zonas conectadas: orilla, aldea, bosque, cañaveral, cascada…
- Secretos: raíces que se cortan, grietas que se rompen y pasadizos.
- Pétalos de corazón escondidos (4 pétalos = 1 corazón).
- Una pantalla con el mapa.

### 3. Objetos que abren caminos

Es lo que más define el género: ves un sitio al que no llegas y vuelves cuando tienes el objeto. Las ideas son nuestras, de ranas:
- la **lengua de Lunar** como gancho, para tirar de cosas y cruzar huecos;
- **semillas que explotan** para romper rocas;
- una **burbuja** para bucear;
- una **luciérnaga farol** para las cuevas oscuras.

### 4. Más mazmorras

Tres o cuatro más, cada una con:
- su tema y su objeto;
- llaves pequeñas y una llave grande;
- su mapa;
- un enemigo fuerte a mitad de camino;
- acertijos que necesiten a las dos ranas;
- un jefe que se vence con el objeto de esa mazmorra.

### 5. Vida

- Una aldea con personajes.
- Una tienda donde gastar las luciérnagas.
- Encargos secundarios: los renacuajos perdidos ya están, y se pueden ampliar.
- Diálogos con retrato: ya lo tienen todos los que hablan (Solar, Lunar, la Avispa, la Abuela Carpa, Pecas y Bruma).

### 6. Acabado de juego completo

- Inventario.
- Tres partidas guardadas.
- Ajustes.
- Créditos.
- Una música por zona.
- Que se pueda instalar en el móvil y jugar sin conexión.

## Siguiente paso propuesto

Una «porción de muestra»: el Capítulo I con calidad de juego terminado antes de añadir más capítulos. Con la fase 1 hecha, faltaría un trocito de las fases 2 y 3:
- la lengua de Lunar como primer objeto nuevo;
- dos zonas más en la orilla, con algún secreto.

Si añadimos mucho contenido sobre un combate flojo, luego hay que rehacerlo todo.

## Cómo nos repartimos

- **Claude:** el código, los mapas, los acertijos, la música y las pruebas.
- **Tú:** los dibujos. Para cada fase hay en `docs/` una lista con sus prompts (la de la fase 1 es `DIBUJOS-FASE-1.md`).
- **Probar en el iPhone:** solo se puede hacer en un iPhone de verdad. Claude solo puede probar en un navegador sin pantalla.
