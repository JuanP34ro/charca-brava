# Charca Brava · Parte 2 · La Canción de la Charca

Es la segunda parte de Charca Brava y vive en la carpeta `aventura/`. De momento está oculta: el clásico no la enlaza y solo se abre yendo a `aventura/` directamente (README de la raíz, «Parte 2»). Cuando se enseñe, se abrirá desde el menú del clásico («PARTE 2») y desde la tarjeta de victoria del Eclipse («SEGUIR LA HISTORIA →»). Es una aventura de acción vista desde arriba, en vertical: se recorren zonas conectadas, se lucha con espada, se resuelven acertijos con las dos ranas, se consiguen objetos y hay una mazmorra con su jefe. Guarda la partida en `localStorage` con la clave `charca-aventura-pro:v1`, separada del clásico.

## La historia: La Canción de la Charca

Después del Eclipse, las cuatro piedras cantoras que mantienen viva la charca empiezan a callarse, y en la Isla del Primer Loto la Corona brilla para alguien. La historia entera, sus personajes y los capítulos que vienen están en `docs/aventura/HISTORIA.md`. Cómo se escriben y se presentan los diálogos está en `docs/aventura/DIALOGOS.md`.

Es una **historia adulta con dibujos bonitos**: tierna por fuera, con heridas por dentro. Hay sed, miedo, orgullo y vejez, contados con pudor y humor seco. Los temas son que **caer forma parte de aprender** y que **en equipo se llega donde no llega nadie sola**, pero **nadie lo dice**: se ve en lo que hacen.

- **Sin moralejas.** Los personajes no dicen lo que sienten: Solar no da las gracias tras las dos losas («No he dicho nada.» «Ya. Por eso.»). Las pruebas fallan si alguien suelta una moraleja.
- **Frases que vuelven con otro sentido.** El «Déjamelo a mí» de Solar acaba en «Lunar. *Tuya.*» en el momento clave de la pelea. El «¡Primera!» de Lunar acaba en «…Segunda. Por esta vez.».
- **Un final con coste.** La rueda vuelve a cantar, pero un poco desafinada. La Abuela Carpa ya no llega tan lejos. La Avispa no era malvada: el verano pasado sus hermanas murieron de sed.
- **Mitad y mitad.** Solar y Lunar pesan lo mismo:
  - cada acertijo necesita a las dos, y a la Avispa solo se la vence con las dos;
  - dicen casi el mismo número de líneas y el mismo número de frases sueltas;
  - tienen el mismo número de páginas en el cuaderno, cinco cada una;
  - las dos se equivocan y las dos aprenden.

  Las pruebas comprueban este reparto.
- **Todos aprenden, cada uno lo suyo y no del todo.** Cada personaje se cree una mentira que le protege de una herida:
  - **Solar** cede el golpe decisivo.
  - **Lunar** entra la segunda, por esta vez, aunque cree que le tocó un poco más.
  - **La Abuela Carpa** reconoce que tardó tres noches en pedir ayuda.
  - **Pecas** vuelve a casa despacio, al lado de Bruma.
  - **Bruma** grita «¡AHORA!» en mitad de la pelea.
  - **La Avispa** se rinde y bebe del canal «como todas».
- **Cuaderno de la charca** (en la pausa). Es un diario de 14 páginas, escrito por quien lo vivió, sin conclusiones. Cada página se gana al vivirla, y sale un momento arriba de la pantalla. No sale mientras alguien habla ni durante la pelea con el jefe. Si se tapa antes de poder leerla, vuelve a salir.
- **Caer enseña algo concreto.** La pantalla de derrota no dice «has perdido»: las ranas dicen, con humor seco, qué las ha pillado y cómo evitarlo. Cuenta los intentos en cada sitio, y desde el tercero da una ayuda más clara.
- **Pedir ayuda.** La Abuela Carpa da la pista de lo que falta cada vez que se le pregunta.

**Conversaciones de cine.** Al hablar:

- **La escena se vuelve cine:**
  - aparecen franjas negras y una viñeta;
  - la cámara se acerca y mira a quien habla;
  - el HUD se va y la música baja.
- **El texto sale letra a letra**, al ritmo y con la voz de cada uno:
  - la Abuela Carpa habla despacio y Lunar deprisa;
  - Bruma susurra en cursiva tenue;
  - el grito de la Avispa tiembla;
  - las palabras que pesan salen en dorado.
- **Bustos.** Quien habla sale en grande junto a la caja, con la cara que pide la línea. Quien escucha queda enfrente, en penumbra. Hay 20 bustos pintados, cinco para Solar y cinco para Lunar. Sus prompts están en `docs/aventura/DIBUJOS-RETRATOS.md`.
- **Hay silencios.** Algunos no se pueden saltar. En ellos se ven las dos caras.
- **Mientras se juega, los personajes hablan sin parar el juego**, en bocadillos. En la pelea:
  - Bruma grita «¡AHORA!» cuando la Avispa se clava;
  - la Avispa grita «¡No volveré a pasar sed!»;
  - Lunar se da cuenta de que «está asustada».

  Lo que dicen cambia cuando han aprendido algo.

Cómo se presenta: con cinemáticas a pantalla completa sobre láminas pintadas. El prólogo y el epílogo empiezan con dos viñetas propias; el resto son fondos del clásico. La cámara se mueve despacio por cada lámina, las piedras cantoras se encienden y la Corona brilla. Suena **La Canción de la Charca**, un tema propio que hace de nana en el prólogo y de fiesta en el epílogo. La portada y la pantalla final también son láminas vivas. La pantalla final enseña las cuatro piedras cantoras: la del molino ya canta y las otras tres esperan al Capítulo II y siguientes.

Los personajes de la historia están pintados. La Abuela Carpa nada bajo el agua y se asoma cuando habla. Pecas y Bruma esperan en sus charcos y dan saltitos cuando los encuentras. La Avispa se queda, arrepentida, mientras confiesa, y después se va volando. La piedra sale del cofre callada y se enciende. Todos tienen retrato en el diálogo.

## Capítulo I · El molino que no canta

0. **Prólogo.** Cuatro láminas: la paz tras el Eclipse, las cuatro piedras cantoras, la del molino que se calla y la Corona, que brilla sola en la isla. Pasan tocando, o solas sin prisa. Se pueden saltar, y volver a ver desde la pausa. Después, el título: «Capítulo I · El molino que no canta».
1. **La orilla.** En el arroyo, la Abuela Carpa se presenta: «una rana sola no arregla una charca». Lunar cruza la primera y, desde la otra orilla, pisa la losa que le tiende el puente a Solar: «Llegar la primera no vale si llego sola». Lunar salta por los nenúfares hasta el cofre de la isla (un corazón más). Después, la acequia está crecida y se ve el molino al otro lado. Nada lo explica: una mata de juncos tapa la salida y solo Lunar llega de un salto a la pasarela de al lado. Al cortarla, el agua se va y la orilla asoma; entonces Solar empuja su tronco a la acequia, que ya es estrecha, para abrir el paso.
2. **Bajo el molino.** Es una mazmorra oscura donde solo dan luz las ranas y las antorchas.
   - La primera puerta se abre con dos losas a la vez: deja a una rana en cada losa. Solar quería abrirla ella sola. Al final dice: «Sola no podía. Gracias, Lunar».
   - Lunar cruza el estanque para coger la llave.
   - Detrás de la cerradura está el escudo de Solar.
   - Hay que empujar un bloque hasta una losa para que el puente del caz quede tendido.
   - Los renacuajos Pecas y Bruma dan pistas sobre la Avispa. Pecas aprende a no ir solo y Bruma a decir fuerte lo que ve.
   - Ante su puerta, Lunar tiene miedo. Solar: «Entonces aprendemos y volvemos a intentarlo. Pero entramos juntas».
3. **La Avispa del Molino.**
   - **Cómo ataca.** Ataca en picado y se queda clavada en el suelo; tras dos golpes vuelve a subir. A media vida empieza a lanzar aguijones.
   - **Cómo se la vence, entre las dos:**
     - Cuando se clava, Lunar le salta encima con SALTO.
     - Con el escudo, Solar le devuelve los aguijones.

     Las dos cosas la dejan mareada, y entonces es cuando más daño recibe.
   - **Al rendirse.** Confiesa que una voz que brillaba como una corona la convenció de que el agua era suya. Solar la deja beber del canal, y ella pide perdón a los renacuajos.
   - **El final.** Aparece la piedra cantora. Lunar: «Mitad y mitad, ¿no? Yo creo que me tocó un poco más.».
   - **La vuelta al patio.** Antes del epílogo se vuelve fuera, con control y sin música. La rueda cruje, arranca y canta el principio de La Canción de la Charca un poco desafinada (la madera tiembla en cada nota). El agua baja por el caz seco hasta la acequia, y allí asoma la Abuela Carpa, que reconoce que ella también tardó en pedir ayuda. Si nadie va hacia el agua, habla igual a los 40 s.
4. **Epílogo.** El agua vuelve a correr y los renacuajos vuelven a casa. Pero bajo las Raíces Huecas algo cava hacia la isla, y la Corona brilla un poco más fuerte. Continuará en el Capítulo II.

## Enemigos

Todos avisan antes de atacar: un destello y un «!» (el pez, con burbujas). Al morir, su silueta blanca se hincha y se deshace en humo.

- **Mosquito**: zumba, apunta y se lanza.
- **Escarabajo**: embiste en línea recta. Su caparazón para los golpes de frente.
- **Avispa**: marca a la rana y baja en picado.
- **Pez escupidor**: nada escondido bajo el agua. Asoma, escupe una bola de barro y se hunde. Solo se le puede dar asomado: con la espada desde la orilla, o devolviéndole el barro con el escudo.
- **Saltamontes**: se agacha, marca en el suelo dónde caerá, salta en arco y da un pisotón al caer. Después se queda un momento quieto: entonces recibe el doble.
- **Caracol acorazado**: la espada da en la concha. Deja babas que frenan. Hay que darle la vuelta con un remolino o con un salto de Lunar encima, y panza arriba recibe el doble.

## Controles

| | Táctil | Teclado | Mando |
|---|---|---|---|
| Mover | Palanca: toca y arrastra en la parte de abajo a la izquierda | WASD o flechas | Palanca izquierda o cruceta |
| Espada / acción (leer, abrir, hablar) | Botón grande | J, Espacio o Intro | A |
| Remolino: tras un tajo, mantén la espada y suelta cuando brille | Mantener el botón grande | Mantener J | Mantener A |
| Habilidad: Lunar salta; Solar rueda (voltereta) o, quieta y con el escudo, se cubre mientras mantienes pulsado | Botón mediano | K o Mayús | B |
| Cambiar de rana | Retrato pequeño | L, Tab o Q | X o Y |
| Pausa | Botón de pausa | P o Esc | Start |

La rana que no manejas te sigue. Si no puede pasar por donde vas, se queda esperando y sale un aviso.

- **Remolino**: la espada da algo más de una vuelta y da a cada enemigo cuando la hoja pasa por él, empezando por donde mira la rana.
- **Voltereta**: Solar rueda casi dos casillas y, mientras rueda, nada la toca. Sin escudo, la habilidad siempre rueda; con escudo, rueda si se mueve y se cubre si está quieta.
- **Mando**: sirve cualquier mando que el navegador reconozca (en el iPhone, los mandos Bluetooth). Al conectarlo sale un aviso con los botones.
- **Cambio de zona**: un círculo se cierra sobre la rana y se abre en la zona nueva. Con «reducir movimiento» es un fundido.
- **Zoom del navegador**: Safari deja ampliar la página aunque se le pida que no (por accesibilidad). En las pantallas de menú, que se desplazan, se podía pellizcar o tocar dos veces y la página se quedaba ampliada al volver a jugar, con los botones de acción fuera de la pantalla. Ahora esas pantallas solo se arrastran en vertical, y el pellizco de Safari está cortado. Si aun así la página queda ampliada, el juego se encoge y se coloca sobre lo que se ve: botones y palanca siguen a la vista, del mismo tamaño y con la misma respuesta.

### Ayudas de control

Sirven para que el juego haga lo que quien juega quería hacer, sin que se note. Los valores están en `AYUDA`, en `nucleo.mjs`.

- **Nada se pierde**: lo que se pulsa mientras la rana está ocupada (un tajo, un salto, una voltereta o el parón de un golpe) se guarda 0,2 s y se hace en cuanto se puede. Antes, saltar a media estocada o dar un tajo justo antes de aterrizar no hacía nada.
- **Puntería de la espada**: si el tajo no va a dar a nadie, la rana se gira hacia el bicho más cercano a tiro (hasta casi media casilla más allá de su alcance). Con la palanca suelta vale cualquier dirección. Con la palanca, solo los que quedan cerca de hacia donde apunta, para no tajar donde no se pide. Si delante hay juncos o una vasija, no se gira: lo que quiere es cortarlos.
- **El tajo no se tuerce**: durante el tajo, la rana sigue mirando adonde tajó aunque se mueva la palanca. Cada tajo nuevo sale hacia donde apunta la palanca.
- **Empujar recto**: si Solar llega a un bloque o un tronco algo desviada, se va centrando sola mientras empuja.
- **Dónde caerá Lunar**: si el salto cruza agua (o cae encima de la Avispa clavada), un óvalo suave marca dónde aterrizará y unos puntos dibujan el arco.
- **Botones con margen**: cada botón táctil responde hasta 5 px fuera de su dibujo, sin pisarse con el de al lado.
- **Teclado**: si se pisan dos direcciones opuestas, manda la última pulsada.
- **Huecos estrechos**: la rana resbala por las esquinas, así que entra en un hueco de una casilla aunque llegue hasta 0,45 casillas desviada.

### Piezas que se encajan

- Si un bloque o un tronco se queda donde ya no puede llegar a nada útil, al rato vuelve a su sitio, con un aviso. «Nada útil» es: una losa que aún falta pisar, para el bloque; agua estrecha donde hacer de puente, para el tronco. Para saberlo, el juego busca todos los empujones posibles desde donde se quedó, como en un rompecabezas de cajas. La búsqueda es optimista: juncos, vasijas, bichos y la otra rana no cuentan como estorbo. Por eso solo la da por perdida cuando de verdad no hay manera.
- Un tronco solo cae al agua donde hace de puente, es decir, si al otro lado hay tierra. En el arroyo ancho no cae: antes se perdía para siempre, porque eso se guarda en la partida. En la acequia crecida tampoco cae, pero no se da por perdido: la búsqueda cuenta la crecida como orilla, porque bajará.

## Ficheros

- `nucleo.mjs`: las reglas del juego, sin dibujo ni sonido: mapas, choques, rutas, losas, enemigos, jefe y guardado. También el remolino, la voltereta, los disparos que el escudo devuelve y las babas del caracol.
- `niveles.mjs`: los mapas del capítulo, escritos como texto, con sus entradas, avisos y diálogos.
- `historia.mjs`: el prólogo y el epílogo (qué lámina, qué luces y qué rótulo), las páginas del Cuaderno de la charca (y qué bandera gana cada una), las frases sueltas que se dicen jugando y las pistas de la pantalla de caer.
- `dialogo.mjs`: el ritmo de cada voz y las marcas del texto (énfasis, susurro, temblor, onda y silencios). Son funciones puras.
- `retratos.mjs`: los bustos del diálogo. Qué caras tiene cada personaje, qué dibujo sale (el busto o, si falta, la figura) y a qué lado se pone cada uno. Son funciones puras.
- `cine.mjs`: las cinemáticas. Pinta una lámina a pantalla completa con un movimiento lento de cámara, fundidos, luces que cantan, luciérnagas y la Corona (`img/corona.webp`, la de Don Zumbón en el clásico).
- `escenario.mjs`: el escenario pintado, al estilo de los fondos de los pilotos (anochecer, agua honda, setas que brillan).
  - El suelo de cada nivel se pinta una sola vez: hierba a pinceladas, caminos de losas que encajan con musgo en las juntas, el bosque continuo que cierra el mapa, sombras suaves y el tono del anochecer.
  - También pinta las rocas, las setas y el resto de cosas pequeñas. Los árboles, los cofres y el molino que pinta él solo se ven si no carga su dibujo.
  - Miles de pinceladas se agrupan por color para que pintar un nivel tarde poco.
- `pintor.mjs`: lo que se mueve, en Canvas 2D.
  - Agua animada, personajes ordenados por profundidad, luces que suman (setas, lotos, ventanas del molino, antorchas) y rayos de luz en la mazmorra.
  - Usa los dibujos pintados del nenúfar, el loto y el tronco (`aventura/a/`) y los juncos del clásico (`aventura/img/juncos.webp`).
  - Usa los 51 dibujos de Aventura Pro (`PINTADOS`). Cada uno tiene su tamaño en casillas y su ancla: el punto que se apoya en el suelo, como los pies, el aguijón, las raíces o la base del cofre.
    - Solar y Lunar, con la cabeza del mismo tamaño que al andar:
      - el tajo en tres tiempos (prepara, tajo y remata) de lado, de frente y de espaldas;
      - la carga y el remolino;
      - el paso intermedio al andar (a, paso, b, paso);
      - la voltereta de Solar, una bola que rueda.
    - El pez escupidor, el saltamontes y el caracol acorazado, con sus poses.
    - La Avispa al apuntar, en picado y clavada por el aguijón.
    - Árboles, cofres, y el molino con su rueda, que gira alrededor del buje y se ve de canto.
  - El dibujo de cada momento sale del mismo reloj que el golpe: el del tajo se ve justo mientras la espada puede dar (`docs/aventura/SINCRONIA-POSES.md`).
  - Si alguno de esos dibujos no carga, el juego sigue con el de antes.
  - El arco del tajo, el aro del remolino, el brillo de la carga en la hoja, el destello de aviso de los enemigos y la marca de dónde caerá el saltamontes.
  - La oscuridad de la mazmorra se pinta a baja resolución.
  - Ni `escenario.mjs` ni `pintor.mjs` usan `shadowBlur` ni `ctx.filter`, porque van lentos en Safari.
- `bichos.mjs`: el pez escupidor, el saltamontes y el caracol dibujados con código. Solo se usan si no cargan sus dibujos.
- `fx.mjs`: partículas, temblor, destellos y cámara lenta. Respeta «reducir movimiento».
- `controles.mjs`: palanca táctil, botones, teclado y mando (Gamepad API). Apunta qué controles se usan, para el registro de pruebas.
- `registro.mjs`: el registro de pruebas. Se guarda solo en el dispositivo y nunca se envía. Apunta el tiempo en cada sitio, las caídas, las heridas, cuándo alguien se queda quieto mucho rato, las piezas encajadas, las pulsaciones que no llegaron a hacerse y el avance. Se lee, se copia o se comparte a mano desde el menú de pausa (`docs/aventura/PRUEBAS-CON-GENTE.md`).
- `sonido.mjs`: efectos sintetizados con Web Audio y música en bucle (`audio/*.m4a`).
- `juego.mjs`: une todo lo anterior: estados, cámara, marcadores, diálogos, menús y guardado.
- `img/`:
  - mosquito, escarabajo, avispa y juncos;
  - los 14 dibujos del primer lote de Aventura Pro: tajos de frente y de espaldas, poses de la Avispa, árboles, cofres, molino y rueda;
  - los 37 de la fase 1: los enemigos nuevos, el tajo en tres tiempos, la carga, el remolino, los pasos y la voltereta. Van a 512 px, que basta para el tamaño en pantalla; los originales de 1024 px están en la rama privada `arte-aventura-pro` del repositorio `charca-brava-aventura` (`fase-1/`).

  Las poses de andar de las ranas y el vuelo del jefe usan los dibujos de `aventura/a/`.

## Probar

- Abrirlo: desde la raíz del repositorio, `python3 -m http.server 8000 --bind 127.0.0.1`, y luego http://127.0.0.1:8000/aventura/ (o http://127.0.0.1:8000/ y «PARTE 2»).
- Pruebas: `node --test tests/*.mjs` (las del clásico y las de la aventura).
  - `tests/aventura-nucleo.test.mjs` juega el capítulo entero sin pantalla: puzles, combate, escudo, jefe y guardado. También prueba el remolino, la voltereta y los tres enemigos nuevos. Y prueba las ayudas de control: que lo pulsado a destiempo se hace luego (pero no lo muy antiguo), la puntería, que el tajo no se tuerce y el centrado al empujar. Por último, prueba que el bloque y los troncos encajados vuelven a su sitio y que ningún tronco se pierde en el agua ancha.
  - `tests/aventura-crecida.test.mjs` prueba la acequia crecida: que ni Lunar la salta de una vez ni el tronco cae, que solo Lunar llega a la pasarela y que, al cortar los juncos, el agua baja de lejos a cerca y deja arena. También comprueba que se recuerda al volver (y en partidas de antes), y que lo que se dice allí no explica qué hacer.
  - `tests/aventura-registro.test.mjs` comprueba que el registro de pruebas se guarda y se resume bien, que ocupa poco y que ni él ni el juego tienen forma de enviar nada por la red.
  - `tests/aventura-pagina.test.mjs` comprueba que existen todos los dibujos y pistas que pide la página.
  - `tests/aventura-zoom.test.mjs` comprueba que la página no se deja ampliar (viewport, pantallas que se desplazan y pellizco de Safari), que el juego se encoge si aun así se amplía, y que la palanca responde igual al dedo con y sin zoom.
  - `tests/aventura-poses.test.mjs` juega combos y remolinos y comprueba que cada golpe cae en el dibujo del tajo, que los tajos se encadenan sin saltos y que el remolino da cuando la hoja pasa.
  - `tests/aventura-historia.test.mjs` comprueba que cada consejo del cuaderno se puede ganar jugando, que la Abuela Carpa da la pista de lo que falta, que cada cosa que hiere tiene su pista al caer y que el final reparte el mérito. También comprueba que las láminas, las luces y la música de las cinemáticas existen, y que cada personaje que habla tiene su retrato. Además vigila el tono: que nadie suelte una moraleja, que los cuadros y las escenas sean cortos, que las marcas estén bien cerradas, que los silencios estén racionados y que Solar y Lunar tengan las mismas frases sueltas. También comprueba que cada cara usada exista, que cada busto que se pide salga en alguna línea y que las ranas compartan lado frente a los demás.

## Música

`python3 tools/componer_aventura.py [orilla|molino|jefe|prologo|epilogo]` vuelve a componer las pistas en `aventura/audio/`. Hace falta numpy, scipy y ffmpeg, y solo se usa en desarrollo. Las partituras están en `tools/musica/aventura.py`, y los instrumentos y la mezcla son los del clásico. El azar va sembrado, así que el resultado siempre es el mismo.

Dibujos y sus prompts: `docs/aventura/DIBUJOS-AVENTURA.md`, `docs/aventura/DIBUJOS-FASE-1.md` y, para la historia (Abuela Carpa, piedra cantora, Pecas, Bruma, Avispa arrepentida y las dos viñetas), `docs/aventura/DIBUJOS-HISTORIA.md`. Los bustos con expresiones del diálogo: `docs/aventura/DIBUJOS-RETRATOS.md`. Cómo van las poses con el golpe: `docs/aventura/SINCRONIA-POSES.md`. La historia: `docs/aventura/HISTORIA.md`. Los diálogos: `docs/aventura/DIALOGOS.md`.
