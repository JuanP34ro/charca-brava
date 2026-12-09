# Diálogos: cómo se escriben y cómo se ven

Cómo hablan los personajes de la aventura y cómo se presenta lo que dicen. El tono de la historia está en [HISTORIA.md](HISTORIA.md).

- Texto: `aventura/niveles.mjs` (conversaciones), `aventura/historia.mjs` (frases sueltas, cuaderno, prólogo y epílogo).
- Ritmo y marcas: `aventura/dialogo.mjs`, funciones puras que se prueban en Node.
- Presentación: `aventura/juego.mjs` (secciones «diálogo», «bustos» y «frases sueltas»), `estilo.css` y `sonido.mjs` (voces).
- Bustos y caras: `aventura/retratos.mjs`, funciones puras que se prueban en Node.

## Cómo se escribe

- **Una idea por cuadro.** Como mucho **82 letras** por cuadro (95 en los carteles) y **8 cuadros** por escena. Las pruebas lo comprueban.
- **Nadie dice la moraleja.** Las pruebas tienen una lista de giros prohibidos: «juntas somos…», «pedir ayuda es…», «lo importante es…», «aprendimos que…», «hay que ayudar…» y parecidos. Miran todo: conversaciones, cuaderno, frases sueltas, prólogo, epílogo y lo que se dice al caer. La lección se ve en lo que hacen.
- **Subtexto.** Se dice otra cosa. Solar no da las gracias: «No he dicho nada.».
- **Cada uno habla a su manera:**
  - **Solar:** corta, seca, frases que acaban en punto.
  - **Lunar:** rápida, pregunta, bromea. «Vale» es solo suyo (las pruebas lo vigilan).
  - **Abuela Carpa:** despacio, irónica, con pausas.
  - **Pecas:** orgulloso, a la defensiva.
  - **Bruma:** susurra hasta que alguien le pregunta.
  - **La Avispa:** grita cuando tiene miedo.
- **Frases que vuelven.** Una frase del principio regresa al final con otro sentido. Ver la lista en [HISTORIA.md](HISTORIA.md#lo-que-enseña-sin-decirlo).

### Marcas dentro del texto

| Marca | Efecto | Ejemplo |
|---|---|---|
| `*palabra*` | Énfasis: dorado y un pequeño golpe. | `…allí. *Sola.*` |
| `~texto~` | Ondea: se dice cantando o medio en sueños. | `~Os oigo desde el canal.~` |
| `^texto^` | Tiembla: grito, rabia o miedo. La voz sube y suena más áspera. | `¿Quién entra en ^MI^ molino?` |
| `_texto_` | Bajito: más pequeño, más tenue, en cursiva y más lento. La voz se oye a menos de la mitad. | `_Está dentro…_` |
| `\|` | Un silencio de casi medio segundo dentro de la frase. | `Id vosotras delante.\| Yo ya no llego tan lejos.` |

Cada marca debe abrirse y cerrarse (las pruebas lo comprueban). Para leer el texto sin marcas: `textoPlano()`.

### Ritmo

- **Velocidad de cada voz** (letras por segundo, `VOZ` en `dialogo.mjs`):

  | Voz | Letras por segundo |
  |---|---|
  | Abuela Carpa | 30 |
  | Bruma | 36 |
  | Solar | 40 |
  | Avispa | 46 |
  | Pecas | 52 |
  | Lunar | 54 |

- **La puntuación hace pausa:**

  | Signo | Pausa |
  |---|---|
  | `…` | 0,48 s |
  | `.` `?` `!` | 0,3 s |
  | `—` | 0,22 s |
  | `,` | 0,12 s |

  Un signo pegado a otro (`?!`, `.»`) no suma pausa.
- **Lo bajito sale un 35 % más lento**, y el énfasis un 15 % más lento.

### Silencios

Un silencio es un cuadro sin texto. La caja se va, la escena se queda quieta y la cámara sigue mirando:

```js
calla(900)        // 0,9 s; un toque lo salta
calla(1400, true) // fijo: no se puede saltar
```

- Como mucho **2 silencios por escena**, de entre 0,5 y 1,6 s.
- Solo **1 o 2 fijos en todo el capítulo**: el de antes de «Decidles a los renacuajos que…» y el de cuando la piedra vuelve a vibrar.
- Un cuadro que solo dice «…» cuenta como silencio con cara: como mucho uno por escena.

### Música

- Una línea con `{ musica: 'calla' }` para la música hasta que acaba la conversación. Se usa en la confesión de la Avispa.
- En las demás conversaciones la música baja al 40 %.

## Cómo se ve

### Modo cine (al hablar)

- **Franjas negras** arriba y abajo (8 % de la pantalla), **viñeta** y el mundo se acerca un **12 %**.
- **La cámara mira a quien habla**, a medio camino entre la rana y el personaje.
- **El HUD se va**: corazones, barra del jefe y avisos.
- **Los carteles no son conversaciones**: no tienen franjas ni cámara.
- **El retrato entra con un pequeño salto** cada vez que cambia quien habla.

### Bustos

Quien habla sale en grande junto a la caja, con la cara que pide la línea. Está en `retratos.mjs`; los dibujos que faltan, en [DIBUJOS-RETRATOS.md](DIBUJOS-RETRATOS.md).

- **Dos huecos**, a izquierda y derecha. Los bustos suben desde detrás de la caja.
- **Quien habla** está iluminado y da un saltito al empezar cada línea. Si grita (`^…^`), tiembla.
- **Quien escucha** sigue en pantalla, enfrente, en penumbra y con la última cara que puso.
- **Los lados:**
  - Solar a la izquierda y Lunar a la derecha.
  - Frente a la Carpa, Pecas, Bruma o la Avispa, las dos ranas comparten la izquierda y se turnan, y el otro personaje queda enfrente.
  - Cada dibujo se voltea para mirar hacia el centro.
- **Las caras:**

  | Personaje | Caras |
  |---|---|
  | Solar | seria, sonrisa, firme, preocupada, orgullo |
  | Lunar | curiosa, pícara, entusiasmo, miedo, pensativa |
  | Abuela Carpa | serena, irónica, triste |
  | Pecas | orgulloso, culpa |
  | Bruma | tímida, segura |
  | Avispa | furia, dolida, arrepentida |

  La primera de cada lista es la de siempre. Solar y Lunar tienen cinco cada una.
- **Cómo se escribe la cara:** es el tercer argumento de `dice()`, por ejemplo `dice('solar', 'No he dicho nada.', 'orgullo')`.
- **En los silencios** se ven las dos caras a plena luz. Un silencio puede cambiar una cara o sacar a alguien: `calla(700, false, { solar: 'orgullo', lunar: 'picara' })`.
- **Los 20 bustos están dibujados.** Si un día faltara el de una cara, saldría la figura entera que ya hay del personaje.
- **Cómo se colocan:**
  - Se apoyan en el borde de arriba de la caja, que tapa unos pocos píxeles del corte.
  - Si los dos se juntan en el centro, quien habla queda delante.
  - En los silencios, el corte de abajo se funde.
- **Sin bustos:**
  - En los carteles y los tesoros.
  - En pantallas bajas (menos de 640 px de alto, como un móvil en horizontal). Ahí vuelve la carita redonda junto al nombre.
- **Con bustos, el nombre** se pone del lado de quien habla.
- **Las pruebas comprueban** que cada cara usada existe y que cada busto que se pide sale en alguna línea, así no se dibuja nada que no se use.

### El texto

- Sale **letra a letra al ritmo de cada voz**, con los efectos de las marcas.
- Las palabras no se parten al cambiar de línea.
- **Lectores de pantalla:** cada línea se lee entera y sin marcas desde un párrafo oculto (`.lector`, `aria-live`). Las letras animadas están ocultas para ellos.

### Voces

Cada personaje tiene una voz de sílabas sintetizada, sin palabras (`VOCES` en `sonido.mjs`):

| Personaje | Cómo suena |
|---|---|
| Abuela Carpa | Grave, lenta, suave |
| Solar | Media, firme |
| Lunar | Aguda, rápida |
| Bruma | Suave y baja de volumen |
| Avispa | Áspera, como un zumbido |

- Suena **una sílaba cada 75 ms como mínimo**, no una por letra.
- **Las preguntas suben** al final.
- **Lo bajito se oye a menos de la mitad** y **lo que tiembla suena más alto y más áspero**.

### Tocar para seguir

- El primer toque completa la línea; el segundo pasa a la siguiente.
- Los toques de los **primeros 130 ms** de una línea no cuentan, para no saltarse una línea sin querer.
- Un silencio normal se salta con un toque; uno fijo, no.

## Frases sueltas (sin parar el juego)

Bocadillos que salen sobre quien habla mientras se juega. Están en `BARKS` (`historia.mjs`) y salen de los eventos del juego (`frasesDe` en `juego.mjs`).

| Evento | Frase | Quién |
|---|---|---|
| Solar empuja algo por primera vez | «Déjamelo a mí.» (una vez) | Solar |
| Cambiar de rana | Lo que dice la que se queda («Te espero aquí.», «Me aburro…») | La otra rana |
| No se puede pasar | «Por ahí no paso, Lunar.» / «¡Eh! ¿Y yo qué?» | Quien lo intenta |
| Las dos se juntan | «Ya estoy.» / «¡Te pillé!» (no siempre) | Quien llega |
| Queda poca vida | «¡Lunar!» / «¡Solar!» | La otra rana |
| La Avispa se lanza | «¡Mía!», «¡^MÍA^!» o «¡Fuera de mi agua!» (no siempre) | La Avispa |
| La Avispa se clava | «¡AHORA!» (si Bruma está a salvo) | Bruma |
| La Avispa se clava con poca vida | «Lunar. *Tuya.*» | Solar |
| Lunar le salta encima | «¡Eso es!» | Solar |
| Solar devuelve un aguijón | «¡Devuelto!» | Lunar |
| Solar encuentra el escudo | «Te queda bien.» (una vez) | Lunar |
| La Avispa se enfurece | «¡No volveré a pasar ^sed^!», y después «Solar… está *asustada*.» | La Avispa y Lunar |
| Los juncos que tapan la acequia ceden | «¡Mira cómo se va!» (una vez) | Lunar |
| La acequia acaba de bajar | «Ahora me toca a mí.» (una vez): el tronco ya sirve | Solar |
| La rueda del molino da su tercera nota (en la vuelta al patio) | «¿La oyes?» y «La oigo.» (una vez): la vuelta de «¿Lo oyes?» «No oigo nada.» del principio | Lunar y Solar |

Reglas:

- **Una frase a la vez**, como mucho 3 en cola y con un respiro de 0,35 s entre una y otra. Una frase importante corta a una que no lo es.
- **Como mucho 30 letras** por frase (las pruebas lo comprueban).
- **Solar y Lunar tienen el mismo número de frases sueltas.**
- **Opciones de cada frase:**
  - `una`: solo una vez en toda la partida; se guarda como bandera `frase:<id>`.
  - `porPelea`: una vez en cada pelea con el jefe.
  - `espera`: segundos antes de poder repetirse.
  - `prob`: no siempre se dice.
- **Lo que dicen cambia cuando han aprendido** (`tras`):
  - Después de las dos losas, la Solar que se queda dice «Ve. Te cubro.» en vez de «No corras.».
  - Después de la antesala, Lunar dice «Te espero. De verdad.» en vez de «Me aburro…».
- **Dónde sale el bocadillo:** no tapa los corazones ni la barra del jefe. Si quien habla está muy arriba, sale por debajo.
- **No hay frases sueltas durante las conversaciones.** Las páginas del cuaderno tampoco salen mientras alguien habla ni durante la pelea.

## Movimiento reducido

Con «reducir movimiento» activado en el sistema:

- Sin zoom y sin letras que tiemblan, ondean o saltan. Las franjas aparecen sin deslizarse.
- Los bocadillos aparecen sin crecer.
- El texto sigue saliendo a su ritmo.

## Límites conocidos

- **iPhone y iPad (Safari) no dejan cambiar el volumen de la música desde la página**, así que allí la música no baja al hablar. Donde importa de verdad (la confesión de la Avispa), la música se **para** con `musica: 'calla'`, y eso sí funciona en iOS.
- Las voces y los efectos se han probado en Chromium de escritorio. Falta probarlos en un iPhone de verdad.
