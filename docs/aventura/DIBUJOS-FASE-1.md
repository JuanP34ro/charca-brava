# Fase 1: dibujos y sus prompts

**Ya están los 37 y conectados al juego.** Los originales están en la rama privada `arte-aventura-pro` del repositorio `charca-brava-aventura` (`fase-1/`), y el juego usa copias de 512 px en `aventura/img/`. Cómo encaja cada pose con el momento del golpe: `SINCRONIA-POSES.md`. Si un dibujo no carga, el juego vuelve al provisional de la última columna.

Esta era la lista, ordenada por lo que más se notaría en el juego.

| # | Qué | Imágenes | Qué se usaba antes |
|---|---|---|---|
| 1 | Enemigos nuevos: pez escupidor, saltamontes y caracol acorazado | 8 | Dibujos hechos con código (`aventura/bichos.mjs`) |
| 2 | Tajo de lado de Solar y Lunar | 2 | La pose de habilidad (`solar-skill`, `lunar-skill`), que no es un tajo |
| 3 | Voltereta de Solar | 1 | La pose agachada, girada por el código |
| 4 | Cargar el remolino y el remolino | 8 | Las poses del tajo, con un brillo y un aro pintados por el código |
| 5 | Pasos intermedios al andar (de 2 a 4 pasos) | 6 | Solo dos pasos: `walk-*-a` y `walk-*-b` |
| 6 | Tajo en tres tiempos: preparar y recuperar | 12 | Solo el momento del corte |

Total: 37 imágenes. Con las tres primeras filas (11 imágenes) ya se nota mucho. Las demás pueden esperar.

## Cómo generarlos

Las reglas son las mismas que en `docs/aventura/DIBUJOS-AVENTURA.md`:

- Una pose por imagen, a 1024×1024 o más.
- Fondo transparente o, si no se puede, verde croma liso `#00ff00`.
- Cuerpo entero, sin sombra en el suelo, sin texto y sin marco.
- La misma cámara de juego, algo elevada, mirando hacia abajo unos 30°.
- Adjunta la referencia del personaje: `aventura/a/solar.webp`, `aventura/a/lunar.webp`. Para los enemigos nuevos, adjunta `aventura/img/escarabajo.webp` como referencia de estilo.
- Las ranas *de lado* miran a la derecha; los enemigos miran **a la izquierda**. El juego les da la vuelta cuando hace falta.

Yo recorto los dibujos, mido dónde apoyan (los pies, la concha, la línea del agua) y los monto en el juego. Si alguno no carga, el juego sigue con el provisional, así que se pueden ir añadiendo de uno en uno.

Súbelos como la otra vez, a tu rama privada `arte-aventura-pro` (repositorio `charca-brava-aventura`), en una carpeta `fase-1/`, con los nombres de la columna «Archivo».

### Estilo común (pegar delante de cada prompt)

```
Glossy 3D cartoon game character render, same character design, colors and proportions as the attached reference image. Top-down action-adventure game sprite: camera slightly above the character looking down at about 30 degrees. Soft lighting from the top-left with a warm rim light, crisp clean edges. Full body visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No ground shadow, no text, no frame, no extra characters, no motion blur.
```

### Estilo de los enemigos (pegar donde ponga [ENEMY STYLE])

```
Glossy 3D cartoon game enemy render, in the same art style, shading and outline thickness as the attached beetle reference image, but a different creature. Top-down action-adventure game sprite: camera slightly above looking down at about 30 degrees. Soft lighting from the top-left with a warm rim light, crisp clean edges. Whole creature visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No ground shadow, no text, no frame, no other characters, no motion blur
```

### Descripciones para pegar donde ponga [SOLAR] o [LUNAR]

- **[SOLAR]**:
  ```
  Solar, a stocky olive-green toad warrior with golden shoulder armor, an orange cape with gold leaf patterns, a brown headband with green tails and a broad golden leaf-shaped sword
  ```
- **[LUNAR]**:
  ```
  Lunar, a slender bright-green frog fencer with big orange eyes, silver armor, a long flowing blue scarf and a thin curved katana with a glowing cyan blade
  ```

## 1. Enemigos nuevos (8 imágenes)

Son diseños nuestros. Todos miran a la izquierda, y todos tienen que caber en el mismo tamaño que el escarabajo.

### Pez escupidor (2)

Vive en las acequias y en el estanque del molino. Asoma, escupe una bola de barro y vuelve a hundirse. Solo se ve la mitad de arriba: dibuja solo lo que queda **por encima del agua**, cortado en línea recta. El juego pinta el agua y las ondas.

```
[ENEMY STYLE]. A grumpy pond fish, half emerged from the water, facing left: bronze and olive scales with a pale cream belly, a spiky orange-red dorsal fin, big round yellow eyes with angry brows, thick pink lips and two short drooping whiskers. Only the upper half of the body is visible, cut cleanly along a perfectly horizontal water line at the bottom of the figure; nothing drawn below that line, no water, no splash. [POSE]
```

| Archivo | [POSE] |
|---|---|
| `pez.webp` | `Mouth closed in a pout, cheeks a bit puffed, glaring forward.` |
| `pez-escupe.webp` | `Mouth wide open in a round O, spitting a small ball of brown mud forward to the left, cheeks puffed, eyes squinting with effort.` |

### Saltamontes (3)

Da saltitos. Cuando ve a una rana se agacha, salta en arco y cae dando un pisotón.

```
[ENEMY STYLE]. A lanky lime-green grasshopper seen from the side, facing left: huge powerful hind legs with darker green chevron stripes, a big glossy dark eye with an angry brow, long thin antennae, segmented abdomen, pale green wings folded along the back. [POSE]
```

| Archivo | [POSE] |
|---|---|
| `saltamontes.webp` | `Standing, alert, hind legs folded in a tall upside-down V, front legs on the ground.` |
| `saltamontes-agacha.webp` | `Crouched low, ready to jump: body pressed to the ground, hind legs folded tight like loaded springs, antennae swept back, eye fixed forward.` |
| `saltamontes-vuela.webp` | `In mid-jump: body tilted nose up, hind legs fully stretched backwards, front legs tucked, wings open showing bright rose-red underwings.` |

### Caracol acorazado (3)

Su concha para la espada. Hay que darle la vuelta con un remolino, o con un salto de Lunar encima.

```
[ENEMY STYLE]. A chunky snail seen from the side, facing left: a hard glossy spiral shell in amber, rust and dark brown with growth ridges, a soft beige body, eye stalks with big round cartoon eyes, a mischievous grin. [POSE]
```

| Archivo | [POSE] |
|---|---|
| `caracol.webp` | `Crawling forward, body stretched out low on the ground, eye stalks up and forward.` |
| `caracol-concha.webp` | `Fully retracted into its shell, only the shell resting on the ground, two tiny eyes peeking out of the dark opening.` |
| `caracol-volteado.webp` | `Flipped upside down: the shell lying on its top on the ground, the soft body and foot in the air wiggling, eye stalks drooping with dizzy spiral eyes.` |

## 2. Tajo de lado (2 imágenes)

Ahora, de lado, se usa la pose de habilidad. De frente y de espaldas ya están los tajos nuevos.

| Archivo | Prompt |
|---|---|
| `solar-tajo-lado.webp` | `[SOLAR]. Sword slash, side view facing right: the broad golden sword at the end of a wide horizontal swing in front of the body to the right, arms extended, body twisted into the strike, cape swinging with the motion, determined face.` |
| `lunar-tajo-lado.webp` | `[LUNAR]. Fast, precise katana slash, side view facing right: the glowing cyan blade at the end of a horizontal swing in front of the body to the right, arm extended, scarf flying with the motion, focused face.` |

## 3. Voltereta de Solar (1 imagen)

El juego gira el dibujo mientras rueda, así que basta con una bola compacta.

| Archivo | Prompt |
|---|---|
| `solar-voltereta.webp` | `[SOLAR]. Tucked into a tight ball in the middle of a forward roll, side view facing right: knees to the chest, arms wrapped around the legs, sword held flat against the back, the orange cape wrapped around the body like a shell, eyes squeezed shut.` |

## 4. Cargar y soltar el remolino (8 imágenes)

Mientras se mantiene la ESPADA, la rana carga el golpe. Al soltar, gira con la espada extendida. El brillo y el aro los pinta el juego.

**Cargar**: 3 direcciones por rana.

```
[SOLAR o LUNAR]. Charging a spin attack, [DIRECTION]: knees bent, weight back, the sword held low and back behind the body with both hands, ready to unleash, intense focused face.
```

| Archivo | [DIRECTION] |
|---|---|
| `solar-carga-lado.webp`, `lunar-carga-lado.webp` | `side view facing right, the blade pointing back to the left` |
| `solar-carga-frente.webp`, `lunar-carga-frente.webp` | `facing the camera, the blade held back over one shoulder` |
| `solar-carga-espalda.webp`, `lunar-carga-espalda.webp` | `seen from behind, walking away from the camera, the blade held back toward the viewer` |

**Remolino**: una por rana. Es el momento del giro, visto desde la cámara de juego.

| Archivo | Prompt |
|---|---|
| `solar-remolino.webp` | `[SOLAR]. Mid spin attack, seen from the top-down game camera: body turning, the broad golden sword held straight out at arm's length sweeping a full circle around the body, cape flaring outward from the spin.` |
| `lunar-remolino.webp` | `[LUNAR]. Mid spin attack, seen from the top-down game camera: body turning, the glowing cyan katana held straight out at arm's length sweeping a full circle around the body, scarf flaring outward from the spin.` |

## 5. Pasos intermedios al andar (6 imágenes)

Ahora andar alterna dos dibujos (un pie delante y luego el otro). Con un paso intermedio entre ellos, los pasos son cuatro: a, paso, b, paso. Así la rana parece andar y no saltar a la pata coja. Basta con un paso intermedio por dirección.

```
[SOLAR o LUNAR]. Walking cycle, passing position, [DIRECTION]: both feet under the body, one foot just lifting off the ground as the other carries the weight, body at its highest point, arms swinging past the hips, relaxed confident walk.
```

| Archivo | [DIRECTION] |
|---|---|
| `solar-paso-lado.webp`, `lunar-paso-lado.webp` | `side view facing right` |
| `solar-paso-frente.webp`, `lunar-paso-frente.webp` | `facing the camera, walking toward the viewer` |
| `solar-paso-espalda.webp`, `lunar-paso-espalda.webp` | `seen from behind, walking away from the camera` |

Importante: que la rana tenga **el mismo tamaño y la misma altura** que en `aventura/a/v2/*-walk-*` y `aventura/a/v6/*-walk-*`. Si no, al andar parecerá que crece y encoge.

## 6. Tajo en tres tiempos (12 imágenes)

Con preparar (antes) y recuperar (después), el tajo tiene peso. Hay que hacer 3 direcciones por rana y por tiempo.

```
[SOLAR o LUNAR]. [MOMENT], [DIRECTION].
```

| Archivos | [MOMENT] |
|---|---|
| `solar-prepara-*.webp`, `lunar-prepara-*.webp` | `Wind-up before a sword slash: sword raised back over the opposite shoulder, body coiled and twisted away from the target, weight on the back foot` |
| `solar-remata-*.webp`, `lunar-remata-*.webp` | `Follow-through right after a sword slash: sword low and past the body on the far side, body leaning forward, cape or scarf still swinging, slight off-balance` |

Cambia `*` por `lado`, `frente` o `espalda`, con estas direcciones:

- `lado`: `side view facing right`
- `frente`: `facing the camera`
- `espalda`: `seen from behind, walking away from the camera`

## Lo que no hace falta dibujar

- **Muertes de enemigos**: el juego hace una silueta blanca que se hincha y se deshace en humo y chispas, a partir del dibujo normal.
- **Destellos, brillos, aros, burbujas, babas y bolas de barro**: los pinta el código.
- **Tinte rojo y parpadeo al recibir un golpe**: también.
