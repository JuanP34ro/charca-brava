# Charca Brava · Arte para Aventura Pro

Este lote añade 14 imágenes WebP transparentes de 1024 × 1024 en `aventura/img/`. Ya están conectadas al juego (véase «Integración», al final). Los 37 dibujos de la fase 1 vinieron después: su lista está en `DIBUJOS-FASE-1.md` y cómo van con el golpe, en `SINCRONIA-POSES.md`.

## Combate

| Archivo | Cuándo usarlo |
|---|---|
| `solar-tajo-frente.webp` | Solar ataca hacia abajo en pantalla |
| `solar-tajo-espalda.webp` | Solar ataca hacia arriba en pantalla |
| `lunar-tajo-frente.webp` | Lunar ataca hacia abajo en pantalla |
| `lunar-tajo-espalda.webp` | Lunar ataca hacia arriba en pantalla |
| `avispa-prepara.webp` | Avispa en `apunta`: anticipación del picado |
| `avispa-picado.webp` | Avispa en `picado`: ataque hacia el blanco |
| `avispa-clavada.webp` | Avispa en `clavada`: pausa vulnerable tras el picado |

Se pueden conservar los ataques laterales actuales. Para las ranas, igualar el tamaño de la cabeza y alinear los pies con la casilla de movimiento de 400 × 350 (pies en y ≈ 334), sin centrar la imagen por el extremo de la espada. Para la Avispa clavada, alinear la punta del aguijón con el punto de contacto. Mantener el arco del tajo, el indicativo de picado y la sombra en capas separadas: no están horneados en los dibujos.

## Escenario

- `arbol-1.webp`, `arbol-2.webp` y `arbol-3.webp`: apoyar las raíces en el suelo y mantener la ordenación por profundidad.
- `cofre-cerrado.webp` y `cofre-abierto.webp`: dibujar en el mismo rectángulo para conservar la alineación de la base. El cofre abierto está vacío para que el juego dibuje el premio.
- `molino.webp` y `molino-rueda.webp`: la rueda viene de frente, sin agua ni edificio. En los originales de 1024 px, el encaje del molino está aproximadamente en (831, 747) y el buje de la rueda en (512, 522). Para animarla de canto, girar alrededor de ese buje y aplicar una proyección horizontal fija después; no girar una elipse ya proyectada.

Si se integran las piezas de escenario en el pintor, conviene declararlas como decorado y conservar los dibujos actuales como alternativa si un WebP no carga.

## Integración

Los 14 dibujos están en la tabla `PINTADOS` de `aventura/pintor.mjs`. Cada uno tiene su tamaño en casillas y su ancla, el punto que se apoya en el suelo. Se cargan aparte: si uno falla, el juego sigue con el dibujo de antes.

- **Tajos.** Son el tiempo central del tajo de frente y de espaldas (el de lado llegó con la fase 1). Se ven justo mientras la espada puede dar.
  - Escalas: Solar 0,33 de frente y de espaldas; Lunar 0,33 de frente y 0,40 de espaldas. Al principio eran 0,29, 0,37, 0,33 y 0,36. Se igualaron al ponerlos junto a la preparación y el remate de la fase 1, para que la cabeza mida lo mismo que al andar.
  - Los pies quedan en la línea de la casilla de 400 × 350.
  - El combo va de ida y vuelta: el segundo tajo pasa por los dibujos al revés. Hay un pequeño impulso hacia donde corta.
  - De espaldas, el arco del tajo se pinta detrás de la rana.
- **Avispa.**
  - `prepara`, al apuntar, a 2,7 casillas, con el cuerpo a la misma altura que en vuelo.
  - `picado`, a 2,6 casillas. El ancla pasa del cuerpo al aguijón durante el picado, para que no dé un salto.
  - `clavada`, a 2,9 casillas, con la punta del aguijón en el punto de contacto; al sacudirse gira alrededor de esa punta.
  - Las tres tienen su destello blanco y su tinte rojo a media vida.
- **Árboles.** Se usan para los árboles sueltos, a 2,4 casillas con las raíces en la casilla. Se mecen desde las raíces y siguen ordenados por profundidad. El bosque cerrado sigue pintado en el suelo.
- **Cofres.** Los dos van en el mismo rectángulo (1,73 casillas), con la base en la misma línea.
- **Molino.**
  - El contenido mide 6 casillas de ancho. La puerta, (407, 905) del original, queda centrada en el camino de la mazmorra.
  - Para que el choque coincida con el muro pintado, en `niveles.mjs` el molino pasa a 5 × 4 casillas (`puerta: 2`), y la columna de su izquierda se puede pisar.
  - La cera, las luces de las ventanas y las sombras del suelo siguen al dibujo.
- **Rueda.**
  - Mide 2,1 casillas de diámetro.
  - Gira alrededor del buje (512, 522) y después se aplasta al 38 % en horizontal. Detrás lleva una silueta oscura que le da grosor.
  - Un eje corto la une al encaje (816, 747).
  - Lo que queda bajo el agua se tapa volviendo a pintar el canal encima, sin recortes.
