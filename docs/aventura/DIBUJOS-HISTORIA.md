# Dibujos de la historia y sus prompts

Los 9 dibujos de la historia del Capítulo I (`docs/aventura/HISTORIA.md`) han llegado y ya están en el juego. Los originales, a 1024 px, están en la rama privada `arte-aventura-pro` (repositorio `charca-brava-aventura`), carpeta `historia/`. En `aventura/img/` hay copias más ligeras: los personajes a 512 px, las piedras a 384 px y las viñetas a calidad 80. La Corona es la del clásico: la que sale volando de Don Zumbón (`aventura/img/corona.webp`, copiada de `assets/eclipse-crown.webp`).

| Archivo | Dónde sale |
|---|---|
| `carpa.webp` | La Abuela Carpa en el arroyo, bajo el agua: el dibujo con el tono del agua encima, meciéndose, con ondas y burbujas en la boca. |
| `carpa-asoma.webp` | Cuando habla, la Abuela Carpa sube desde la línea del agua mirando a la rana, con espuma alrededor; al acabar, se vuelve a hundir. Su cara es el retrato del diálogo. |
| `piedra-cantora.webp` | El tesoro del cofre final, el dibujo del diálogo del tesoro y la piedra del molino en la pantalla final. |
| `piedra-callada.webp` | Sale callada del cofre y se enciende con un destello. En la pantalla final, las tres piedras que faltan: raíces, cascada y cueva. |
| `pecas.webp`, `bruma.webp` | En su charco de la mazmorra: se mecen con una «?» encima hasta que hablas con ellos, y después dan saltitos. Miran a la rana. Sus caras son sus retratos. |
| `avispa-arrepentida.webp` | Al rendirse, la Avispa se queda flotando junto al corazón mientras confiesa, con este retrato, y después se va volando. |
| `prologo-isla.webp` | Primera lámina del prólogo, con la luz del atardecer y la Corona encendiéndose. |
| `epilogo-casa.webp` | Primera lámina del epílogo: de la rueda, que vuelve a cantar, a los renacuajos en casa. |

Los retratos (`retrato-carpa.webp`, `retrato-pecas.webp`, `retrato-bruma.webp` y `retrato-avispa-arrepentida.webp`) son recortes de la cara, de 112 px. Si algún dibujo no carga, el juego sigue con el de código.

Lo que sigue son los prompts con que se hicieron, por si hay que repetir alguno.

| Orden | Archivo | Qué | Adjuntar al generar |
|---|---|---|---|
| 1 | `carpa.webp` | La Abuela Carpa bajo el agua, vista desde arriba | `ref-pez.png` |
| 2 | `carpa-asoma.webp` | La Abuela Carpa asomada (también es su retrato) | `ref-pez.png` |
| 3 | `piedra-cantora.webp` | La piedra cantora encendida | `ref-corona.png` |
| 4 | `piedra-callada.webp` | La misma piedra, callada | el resultado de la 3 |
| 5 | `pecas.webp` | Pecas | `ref-lunar.png` |
| 6 | `bruma.webp` | Bruma | `ref-lunar.png` y el resultado de la 5 |
| 7 | `avispa-arrepentida.webp` | La Avispa cuando confiesa | `ref-avispa.png` |
| 8 | `prologo-isla.webp` | Viñeta: las ranas dejan la Corona en la isla | `ref-estilo-laminas.png`, `ref-isla.png`, `ref-corona.png`, `ref-solar.png`, `ref-lunar.png` |
| 9 | `epilogo-casa.webp` | Viñeta: los renacuajos vuelven a casa | `ref-estilo-laminas.png`, `ref-molino.png`, `ref-solar.png`, `ref-lunar.png`, y Pecas y Bruma |

Las referencias son dibujos del propio juego:

| Referencia | Dibujo |
|---|---|
| `ref-pez.png` | `aventura/img/pez.webp` |
| `ref-avispa.png` | `aventura/a/avispa.webp` |
| `ref-solar.png` | `aventura/a/solar.webp` |
| `ref-lunar.png` | `aventura/a/lunar.webp` |
| `ref-corona.png` | `aventura/img/corona.webp` |
| `ref-estilo-laminas.png` | `aventura/a/v5/ending.webp` |
| `ref-isla.png` | `dist/a/v5/island-calm.webp` (en el repositorio `charca-brava-aventura`) |
| `ref-molino.png` | `aventura/a/molino.webp` |

Reglas:

- Personajes y objetos: 1024×1024 o más, fondo transparente o, si no se puede, verde croma liso `#00ff00`.
- Viñetas: escenas enteras en vertical 2:3 (1024×1536), como los fondos del clásico.

Van a la rama privada `arte-aventura-pro` (repositorio `charca-brava-aventura`), en la carpeta `historia/`, con estos nombres.

## 1. `carpa.webp`

```
Glossy 3D cartoon game character render, in the same art style, shading and outline thickness as the attached fish, but a different and much bigger creature. The Grandmother Carp: a very old, large, kind common carp. Warm bronze and gold scales, a few pale silver scales of old age on the head and back, soft frayed edges on the fins, a round belly, heavy sleepy eyelids over big kind amber eyes, and two long white whiskers that droop like a gentle grandmother's moustache. Calm, wise and a little amused. Seen from directly above, as she swims just under the surface of the water: head pointing to the right, body gently curved in an S, tail and fins spread. Draw only the fish: no water, no ripples, no reflections. Soft lighting from the top-left with a warm rim light, crisp clean edges. Whole fish visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No shadow, no text, no frame, no other characters.
```

## 2. `carpa-asoma.webp`

```
Glossy 3D cartoon game character render, in the same art style, shading and outline thickness as the attached fish, but a different and much bigger creature. The Grandmother Carp: a very old, large, kind common carp. Warm bronze and gold scales, a few pale silver scales of old age on the head, heavy sleepy eyelids over big kind amber eyes, and two long white whiskers that droop like a gentle grandmother's moustache. Her head and the top of her back emerge from the water, facing the viewer and turned slightly to the left, mouth open in a round friendly "blub" as if speaking, one eyebrow raised with a warm smile. Calm, wise and a little amused. Camera slightly above, looking down about 30 degrees. Only the part above the water is visible, cut cleanly along a perfectly horizontal water line at the bottom: nothing drawn below that line, no water, no splash. Soft lighting from the top-left with a warm rim light, crisp clean edges. Centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No shadow, no text, no frame, no other characters.
```

## 3. `piedra-cantora.webp`

```
Glossy 3D cartoon game item render, in the same art style, shading and outline thickness as the attached crown, but a different object. A singing stone: a smooth round river stone the size of a frog's head, slightly flattened, with a spiral carved on its face and three thin wavy lines around the spiral, like a song. It is alive: pale teal stone glowing from inside with a soft aqua light, the carved spiral and lines shining brighter, a few tiny water droplets and sparkles floating around it. Seen from slightly above and in front. Soft lighting from the top-left, crisp clean edges. Centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No text, no frame, no shadow, no stand.
```

## 4. `piedra-callada.webp`

Mejor generarla a partir de la 3, para que sea la misma piedra.

```
The same stone as the attached image, same shape, same carved spiral and wavy lines, same art style, but it has gone silent: dull grey-blue stone with no glow at all, the carved spiral faded and a little dusty, a thin crack across one side, no droplets, no sparkles. Sad but not broken. Same camera and lighting. Transparent background (or flat pure #00ff00 green if transparency is not possible). No text, no frame, no shadow.
```

## 5. `pecas.webp`

```
Glossy 3D cartoon game character render, in the same art style, shading and outline thickness as the attached frog, but a different character. Top-down action-adventure game sprite: camera slightly above, looking down at about 30 degrees. Pecas, a small cute tadpole: a big round head, a short wiggly tail and two tiny back legs just starting to grow, big shiny eyes. Olive-green with lots of orange freckles across the head, a cheeky open grin and raised eyebrows, the tail curled up with excitement. Bold and chatty. Facing the viewer, floating as if on land. Soft lighting from the top-left with a warm rim light, crisp clean edges. Whole character visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No ground shadow, no text, no frame, no other characters.
```

## 6. `bruma.webp`

Adjunta también el resultado de Pecas, para que parezcan hermanos.

```
Glossy 3D cartoon game character render, in the same art style, shading and outline thickness as the attached images. Top-down action-adventure game sprite: camera slightly above, looking down at about 30 degrees. Bruma, a small cute tadpole, the same species and size as the attached tadpole: a big round head, a short tail and two tiny back legs just starting to grow, big shiny eyes. Pale misty grey-blue, a slightly translucent tail, half-closed thoughtful eyes and a small shy smile, the tail curled around the body. Quiet and observant. Facing the viewer, floating as if on land. Soft lighting from the top-left with a warm rim light, crisp clean edges. Whole character visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No ground shadow, no text, no frame, no other characters.
```

## 7. `avispa-arrepentida.webp`

```
Glossy 3D cartoon game character render: the same wasp character as the attached image, same design, colors and proportions, now ashamed and sorry. Hovering low, wings drooping, antennae bent down, looking down to the side with big sad eyes, the stinger tucked under, two front legs pressed together shyly. Facing left. Camera slightly above, looking down at about 30 degrees. Soft lighting from the top-left with a warm rim light, crisp clean edges. Whole character visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No shadow, no text, no frame, no other characters.
```

## 8. `prologo-isla.webp` (opcional)

```
Painted storybook illustration for a cozy adventure game, in the same art style, colors and lighting as the attached pond scene with the two frogs: lush pond with reeds, lily pads and pink water lilies, soft glowing light, rich detail but a clear readable composition. Vertical 2:3 frame. At sunset, on the small round island of carved stone in the middle of a calm pond (as in the attached island image), two frog heroes gently place the small golden crown from the attached crown image (round golden ball tips, red diamond gems) on a mossy stone pedestal in the centre. On the left, Solar: a stocky olive-green toad warrior with golden shoulder armor, an orange cape with gold leaf patterns, a brown headband with green tails and a broad golden leaf-shaped sword. On the right, Lunar: a slender bright-green frog fencer with big orange eyes, silver armor, a long flowing blue scarf and a thin curved katana with a glowing cyan blade. Same designs as the attached character images. Both calm and relieved, seen from a three-quarter view. The action in the upper and middle part of the frame; the bottom third is calm water (text goes there). Pink lotus flowers around the island, warm golden reflections on the water. No text, no letters, no frame, no border, no watermark. Gentle and warm, suitable for young children.
```

## 9. `epilogo-casa.webp` (opcional)

Adjunta también Pecas y Bruma, si ya están.

```
Painted storybook illustration for a cozy adventure game, in the same art style, colors and lighting as the attached pond scene with the two frogs: lush pond with reeds, lily pads and pink water lilies, soft glowing light, rich detail but a clear readable composition. Vertical 2:3 frame. Morning at the old wooden watermill (as in the attached mill image): the big wheel turning again and clear water running down the wooden channel into the pond, sparkling. A dozen tiny cute tadpoles swim happily back towards a lily-pad nursery near the mill; two of them in front, one olive-green with orange freckles and one pale misty grey-blue. In the background, on the bank, the two frog heroes wave goodbye: Solar, a stocky olive-green toad warrior with golden shoulder armor and an orange cape, and Lunar, a slender bright-green frog fencer with silver armor and a long blue scarf, same designs as the attached character images. Joyful and peaceful. The action in the upper and middle part of the frame; the bottom third is calm water (text goes there). No text, no letters, no frame, no border, no watermark. Gentle and warm, suitable for young children.
```
