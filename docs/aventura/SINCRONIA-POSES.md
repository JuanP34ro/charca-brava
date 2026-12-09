# Sincronía de las poses con el golpe

Qué dibujo se ve en cada momento de un ataque y por qué coincide con el instante en que la espada da de verdad. Sirve para redibujar una pose o cambiar los tiempos sin que se desajusten.

![Tajo en tres tiempos: prepara, golpe y remata, con la ventana en que la espada da](img/sincronia-tajo.webp)

*Fotogramas sacados del juego. Arriba de cada fila, la pose; debajo, la línea de tiempo del tajo. El triángulo rojo es el fotograma en que el caracol recibe el golpe.*

## La regla: un solo reloj

El núcleo (`aventura/nucleo.mjs`) decide cuándo puede dar la espada. Con `RANAS.*.espada`, la espada da entre `desde` y `hasta`. El pintor (`faseTajo` en `pintor.mjs`) elige el dibujo **con esos mismos números**: no hay una segunda línea de tiempo para los dibujos.

- Antes de `desde`: **prepara**.
- Entre `desde` y `hasta`: **tajo**. Es justo cuando la espada puede dar.
- Después de `hasta`: **remata**.

Si alguien cambia los tiempos en el núcleo, los dibujos los siguen solos.

## El tajo

| | Solar | Lunar |
|---|---|---|
| Duración | 0,36 s | 0,26 s |
| **prepara** | 0 – 0,08 s · unos 4 fotogramas | 0 – 0,04 s · unos 2 fotogramas |
| **tajo** (la espada da) | 0,08 – 0,22 s · 9 fotogramas | 0,04 – 0,16 s · 7 fotogramas |
| **remata** | 0,22 – 0,36 s · 8 fotogramas | 0,16 – 0,26 s · 6 fotogramas |

Los fotogramas son a 60 por segundo. Cuando un tajo empieza justo al acabar el anterior, la primera pose dura un fotograma más.

- **Parón al dar.** Cuando la espada da, el juego se congela 0,055 s (unos 4 fotogramas), o 0,09 s (unos 6) si el enemigo muere. Como solo se puede dar dentro de la ventana, lo que se queda quieto en pantalla es siempre el dibujo del tajo.
- **El arco de luz** sale cuando la espada empieza a dar, barre hasta que deja de dar y se apaga durante el remate.
- **El impulso.** La rana se adelanta un poco (0,07 casillas) hacia donde corta. Es máximo en mitad de la ventana y vuelve a cero al acabar el tajo.

## El combo: ida y vuelta

Cada golpe del combo corta en el sentido contrario al anterior (`espada.lado`), así que el tajo de vuelta pone los dibujos al revés: **remata → tajo → prepara**. Así cada tajo empieza en la pose en que acabó el anterior y el combo no da saltos:

```
prepara → TAJO → remata | remata → TAJO → prepara | prepara → TAJO → remata
```

El arco de luz barre en el mismo sentido en que se mueve la espada de un dibujo al siguiente, tanto a la ida como a la vuelta. De prepara a remata, la espada va:
- **de lado**, de arriba abajo (si la rana mira a la izquierda, ese tajo es el de vuelta);
- **de frente** (el dibujo va volteado), de derecha a izquierda;
- **de espaldas**, de izquierda a derecha.

Para encadenar, se vuelve a pulsar ESPADA pasada la mitad del tajo (el 45 %). El siguiente sale en cuanto acaba este.

## Cargar y remolino

- **Cargar.** Tras un tajo, al mantener ESPADA, la rana se pone en la pose `carga` de su vista. El brillo va en la hoja de la espada, medida en cada dibujo (`HOJA_CARGA`). Se llena en 0,62 s con Solar y en 0,5 s con Lunar.
- **Remolino.** La espada da 1,15 vueltas: rápida al principio y frenando al final. Dura 0,42 s con Solar y 0,36 s con Lunar. El dibujo cambia según hacia dónde apunte la hoja:
  - a un lado, el dibujo `remolino` (volteado a la izquierda);
  - abajo, el tajo de frente;
  - arriba, el tajo de espaldas.
- **A quién da y cuándo.** El remolino da a cada enemigo **cuando la hoja pasa por él**: en pantalla gira de derecha a abajo, luego a izquierda y luego arriba.
  - Puede dar desde 0,03 s hasta 0,05 s antes de acabar.
  - Lo que está pegado a la rana (a menos de 0,35 casillas) recibe el golpe enseguida.
  - El núcleo y el pintor usan la misma cuenta (`barridoRemolino` y `REMOLINO` en `nucleo.mjs`). Por eso el aro dibujado y el golpe van juntos.
  - Lo de delante recibe el golpe en el primer fotograma en que puede dar; lo de detrás llega unas décimas después.

## Voltereta y andar

- **Voltereta.** La bola gira alrededor de su centro, una vuelta entera en 0,3 s, y su centro va a la altura de su radio, así que rueda sobre el suelo. Mientras rueda, nada la toca.
- **Andar.** Cuatro dibujos, a, paso, b, paso, cada 0,84 casillas andadas. Van con la distancia andada y no con el tiempo, así que los pies no patinan. El balanceo sube al máximo en los dos `paso`.

## Tamaños y anclas

Cada dibujo tiene en `PINTADOS` su tamaño (casillas que ocupa la imagen cuadrada) y su ancla (el punto que pisa el suelo).

- **Ranas.** La cabeza mide lo mismo que al andar, y los pies caen en la línea de la casilla de 400 × 350. Así la rana no crece ni encoge al cambiar de pose.
- **Tajos de antes.** Al ponerlos junto a los tiempos nuevos, tres se veían de otro tamaño y se igualaron:
  - el tajo de frente de Solar (1,58 → 1,80 casillas);
  - el tajo de espaldas de Solar (2,01 → 1,82);
  - el tajo de espaldas de Lunar (1,88 → 2,07).
- **Enemigos.**
  - El pez se apoya en la línea del agua.
  - Las tres conchas del caracol miden lo mismo.
  - El saltamontes agachado se apoya en las patas.

## Si se redibuja una pose o se cambian los tiempos

- **Tiempos.** Se cambian en `RANAS` (`nucleo.mjs`) y nada más. Después, `node --test tests/*.mjs`. `tests/aventura-poses.test.mjs` juega combos y remolinos con el núcleo y comprueba tres cosas:
  - cada golpe cae en el dibujo del tajo;
  - los tajos se encadenan sin saltos;
  - el remolino da en el orden en que gira.
- **Dibujos.** Mismo nombre, fondo transparente, cuerpo entero y la misma cámara.
  - Si cambian el tamaño o dónde apoyan los pies, se ajusta su línea en `PINTADOS`: `[ruta, casillas, ancla x, ancla y]`.
  - Si cambia la hoja de una pose de carga, también su punto en `HOJA_CARGA`.
- **Qué debe enseñar cada tiempo.**
  - `prepara`: la espada atrás, lista para cortar. Se ve muy poco (2 – 4 fotogramas), así que tiene que leerse de un vistazo.
  - `tajo`: el corte. Es el que más se ve, y el que se queda quieto en el parón.
  - `remata`: la espada pasada, al otro lado. Es también la pose con la que empieza el tajo de vuelta.
