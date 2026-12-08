# Dibujos nuevos para el Eclipse: lista y prompts

**Estado:** todos los dibujos de esta lista están ya en el juego:

- los 4 imprescindibles (11 imágenes);
- la segunda tanda (golpeadas y victoria, 4 imágenes);
- la tercera tanda (Don Zumbón golpeado y derrotado) y el opcional 5 (renace);
- la cuarta tanda (escenario: sol y luna, plantas en primer plano y flores de loto, 8 imágenes);
- la quinta tanda (las 4 viñetas del prólogo y el epílogo; el prólogo está retirado por ahora).

Para volver a montarlos, por ejemplo si cambias una pose, ejecuta `python3 tools/montar_poses.py CARPETA_CON_LOS_PNG [OTRA_CARPETA…]`. Crea:

- `solar-poses-up.webp` y `lunar-poses-up.webp`: 6 casillas de 645×540 (guardia, preparación, estocada, recuperación, golpeada y victoria).
- `frog-fallen.webp`, `frog-kneel.webp` y `frog-ascend.webp`.

También actualiza los puntos de pies, empuñadura y punta en `duel-rig.mjs`. La cruz de cada espada está medida a mano dentro del script (`HILT`): si cambia el dibujo, hay que medirla otra vez. Si una pose llega dibujada a otro tamaño, se corrige en `SCALE_FIX` para que la cabeza mida lo mismo en todas.

Si cambias las tiras, sube también la versión `?v=poses-…` en `game.mjs` y `sw.js`, para que ningún móvil mezcle el código nuevo con la tira antigua.

## Cómo generarlos

- **Una pose por imagen**, a 1024×1024 o más. Fondo transparente o, si no se puede, un color liso (verde croma `#00ff00`). Luego se recorta y se monta en la tira.
- **Adjunta siempre las referencias** para que el personaje sea el mismo:
  - Solar: `assets/solar.webp`.
  - Lunar: `assets/lunar.webp`.
  - Ranas normales: `assets/frog-actions-v2.png`.
  - Don Zumbón: `assets/eclipse-beetle.webp`.
- **Cuerpo entero y la misma cámara en todas las poses**: a la altura de la rana, ligeramente desde arriba. Que nada quede cortado.
- **Sin sombra en el suelo, sin texto y sin marco.** Las sombras, los brillos y los tintes los pone el juego.
- **Mirando a la derecha.** El juego voltea a Lunar, que está a la derecha de la pantalla.
- Medidas finales (las monto yo):
  - Tiras de **1720×316 px**: 4 casillas de 430×316.
  - Los pies, en la línea **y = 311** de cada casilla.
  - La rana mide unos 250 px de alto. Es la misma escala que las poses antiguas (el script monta ahora casillas de 645×540: 1,5× de ancho y más altas para las espadas en alto).

Los prompts están en inglés porque los generadores de imágenes lo entienden mejor. Pega primero el **estilo común** y después el prompt de cada dibujo.

### Estilo común (pegar delante de cada prompt)

```
Glossy 3D cartoon game character render, same character design, colors and proportions as the attached reference image. Soft studio lighting from the top-left with a warm rim light, crisp clean edges, high detail on armor and skin texture. Full body visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No ground shadow, no text, no frame, no extra characters, no motion blur.
```

## Imprescindibles

### 1. Solar mirando a Don Zumbón (4 poses → `solar-poses-up.webp`)

Solar: un sapo robusto de color verde oliva con armadura dorada, capa naranja con hojas doradas, cinta marrón con colas verdes, medallón con un sol y una espada ancha dorada en forma de hoja.

```
Solar, a stocky olive-green toad warrior with golden armor, an orange cape with gold leaf patterns, a brown headband with green tails, a sun medallion on the chest and a broad golden leaf-shaped sword. Three-quarter view facing right. The enemy is flying high above and to the right, so his head is tilted back and his eyes look UP to the upper right at about 45 degrees, determined and brave.
Pose: [POSE]
```

Cambia `[POSE]` por cada una de estas cuatro:

1. `guard stance, knees bent, sword held up in front of the chest pointing to the sky, eyes locked on the enemy above`
2. `wind-up: sword pulled back over the shoulder with both hands, body coiled, weight on the back leg, still looking up`
3. `upward strike: leaping slash toward the upper right, arms fully extended, sword pointing up-right at about 60 degrees, cape flying behind, back foot pushing off the ground`
4. `recovery: landing back into guard, sword angled up, cape settling, still watching the sky`

### 2. Lunar mirando a Don Zumbón (4 poses → `lunar-poses-up.webp`)

Lunar: una rana esbelta de color verde vivo con ojos naranjas grandes, armadura plateada, bufanda azul al viento y una katana fina y curva que brilla en cian.

```
Lunar, a slender bright-green frog fencer with big orange eyes, silver armor, a long flowing blue scarf and a thin curved katana with a glowing cyan blade. Three-quarter view facing right. The enemy is flying high above and to the right, so her head is tilted back and her eyes look UP to the upper right at about 45 degrees, calm and focused.
Pose: [POSE]
```

1. `fencing guard, light on her feet, katana raised diagonally in front, eyes on the enemy above`
2. `wind-up: katana drawn back low by the hip, body twisted, scarf swirling, still looking up`
3. `rising thrust: lunging upward to the upper right, arm fully extended, katana pointing up-right at about 60 degrees, scarf streaming behind`
4. `recovery: back in guard, katana angled up, scarf falling, still watching the sky`

### 3. Ranas derribadas (2 poses → `frogs-fallen.webp`)

Las ranas normales, antes de transformarse. Es el momento de «todo parece perdido».

```
A cute cartoon green frog with a cream belly, big yellow-orange eyes and a small silver sword with a golden hilt, exactly like the attached reference sprite sheet.
Pose: [POSE]
```

1. `knocked down, lying flat on its back on the ground, head to the left, arms and legs limp, eyes half closed and dazed, the sword dropped on the ground next to its hand. Seen from the side, slightly from above`
2. `exhausted, kneeling on one knee and leaning on its sword planted in the ground, head bowed but eyes looking up with a spark of hope`

### 4. La luz las transforma (1 pose → `frog-ascend.webp`)

El juego tiñe esta imagen de oro (Solar) o de azul (Lunar), así que basta con una.

```
A cute cartoon green frog with a cream belly and big eyes, exactly like the attached reference. Floating in the air, rising upward, arms open wide, legs relaxed hanging down, head tilted up toward the sky, eyes closed with a peaceful, hopeful smile. The sword floats beside its hand. Front three-quarter view.
```

## Segunda tanda: el fallo y la victoria

Ya están en el juego. Antes, cuando fallabas, Solar y Lunar solo se echaban un poco hacia atrás, y en el final recibían la corona quietas, en guardia. Con estas 4 poses se entiende de un vistazo que les han dado y que han ganado.

Igual que antes: pega el **estilo común** delante, una pose por imagen, fondo transparente y mirando a la derecha. Nombres de archivo: `solar-05-golpeada.png`, `solar-06-victoria.png`, `lunar-05-golpeada.png` y `lunar-06-victoria.png`.

### 7. Solar recibe el golpe

```
Solar, a stocky olive-green toad warrior with golden armor, an orange cape with gold leaf patterns, a brown headband with green tails, a sun medallion on the chest and a broad golden leaf-shaped sword. Three-quarter view facing right. He has just been hit by a blast of purple energy coming from above and to the right: knocked back off balance, leaning backward with one foot lifted off the ground, eyes squeezed shut in pain, mouth open in a grunt, cape blown back, still gripping the golden sword raised in front of him like a shield.
```

### 8. Lunar recibe el golpe

```
Lunar, a slender bright-green frog fencer with big orange eyes, silver armor, a long flowing blue scarf and a thin curved katana with a glowing cyan blade. Three-quarter view facing right. She has just been hit by a blast of purple energy coming from above and to the right: knocked back off balance, leaning backward, one arm thrown up to protect her face, eyes squeezed shut, scarf whipping backward, katana held low and trailing behind her.
```

### 9. Solar celebra la victoria

```
Solar, a stocky olive-green toad warrior with golden armor, an orange cape with gold leaf patterns, a brown headband with green tails, a sun medallion on the chest and a broad golden leaf-shaped sword. Three-quarter view facing right. Victory pose: standing tall and proud with feet planted, golden sword raised straight up to the sky with one arm, other fist clenched in triumph, huge joyful open-mouth smile, eyes looking up, cape flowing in the wind.
```

### 10. Lunar celebra la victoria

```
Lunar, a slender bright-green frog fencer with big orange eyes, silver armor, a long flowing blue scarf and a thin curved katana with a glowing cyan blade. Three-quarter view facing right. Victory pose: standing light on her toes, katana raised straight up to the sky, other hand open in celebration, big happy smile, eyes looking up, scarf flowing in the wind.
```

## Tercera tanda: Don Zumbón golpeado y derrotado

**Ya está en el juego, con el opcional 5.** Para volver a prepararlos, ejecuta `python3 tools/montar_zumbon.py CARPETA` con `zumbon-golpeado.png`, `zumbon-derrotado.png` y `zumbon-renace.png`. Los deja en `assets/eclipse-hurt.webp`, `eclipse-defeated.webp` y `eclipse-rebirth.webp`, a la misma escala que `eclipse-beetle.webp` y con los pies abajo. Si cambias uno, hay que volver a medir su cuerpo y las bisagras de las alas (`BOSS_RIGS` en `eclipse-scene.mjs`; las alas son lo que queda fuera del cuerpo a cada lado) o el punto de la corona (`DEFEATED_RIG` en `boss-fx.mjs`). Sube también la versión `?v=zumbon-…` en `game.mjs` y `sw.js`.

- **Referencia:** adjunta `assets/eclipse-beetle.webp` (la Forma Eclipse) y pega el **estilo común** delante.
- **De frente, con la misma cámara y el mismo encuadre que la referencia:** el escarabajo entero, con las alas abiertas a los lados.
- **Las alas, separadas del cuerpo**, sin taparlo, como en la referencia. Así puedo recortarlas y seguir moviéndolas. Si salen pegadas al cuerpo, uso el dibujo entero y en esos momentos las alas no aletean.
- **En horizontal (1536×1024)**: Don Zumbón es más ancho que alto, y así caben las alas sin cortarse.
- Nombres de archivo: `zumbon-golpeado.png`, `zumbon-derrotado.png` y, si haces el opcional 5, `zumbon-renace.png`.

### 11. Don Zumbón recibe el golpe

```
The royal beetle boss from the attached reference: a purple armored beetle with a big golden crescent horn, a small golden crown and translucent violet wings. Exactly the same character, colors, proportions and front view as the reference, same camera and framing. He has just been struck by a glowing golden sword slash coming from below: recoiling backward, head jerked up, eyes squeezed shut, mouth wide open in a pained roar, the golden horn tilted to one side, a bright crack of golden light across the chest armor, the crown knocked crooked but still on his head. Both wings still spread wide to the sides, fully visible and not covering the body.
```

### 12. Don Zumbón derrotado

```
The royal beetle boss from the attached reference: a purple armored beetle with a big golden crescent horn and translucent violet wings. Exactly the same character, colors and proportions as the reference, front view, same camera. Defeated and falling backward out of the sky: body tilted back, legs limp and dangling, wings drooping and crumpled at the edges, dizzy spiral eyes, tongue sticking out, the armor cracked with fading violet light leaking from the cracks. He has lost his crown: no crown on his head.
```

**Sin corona a propósito:** en el juego la corona sale volando sola hacia Solar y Lunar.

## Opcionales (para lucir más)

### 5. Don Zumbón renace (1 pose → `eclipse-rebirth.webp`)

```
The royal beetle boss from the attached reference (purple armored beetle with a golden crescent horn, a golden crown and translucent violet wings). Rearing up on its hind legs, wings spread fully open, roaring with its mouth open, the crown and horn glowing, cracks of violet energy across the armor. Front view, slightly from below so it looks huge and menacing.
```

El 6 (el sol y la luna) ha pasado a la cuarta tanda, más abajo.

## Cuarta tanda: el escenario

**Ya está en el juego.** Para volver a prepararlos, por ejemplo si cambias uno, ejecuta `python3 tools/montar_ambiente.py CARPETA_CON_LOS_8_DIBUJOS`: recorta el margen, los reduce al tamaño que hace falta en un iPhone y escribe los `.webp` en `assets/`. Imprime las medidas que usa el código (radio del disco del sol y la luna, punto donde flota la hoja del loto y base de los tallos); si cambian, cópialas en `ambient.mjs`, `menu-scene.mjs`, `eclipse-scene.mjs` y `boss-fx.mjs`. Sube también la versión `?v=amb-…` de estos dibujos en `game.mjs` y `sw.js`.

- **Referencia:** adjunta `assets/pond.webp` (el fondo de la charca) y pega el **estilo del escenario** delante de cada prompt (no el estilo común, que es para personajes).
- **Una pieza por imagen**, fondo transparente o verde croma `#00ff00` liso, sin texto ni marco.
- Nombres de archivo: los que pone en cada título.

### Estilo del escenario (pegar delante de cada prompt de esta tanda)

```
Painterly fantasy game art in the exact style, palette and lighting of the attached night pond illustration: deep teal and blue night, soft magical glow, warm moonlight, gentle bioluminescent accents, smooth brush shading with crisp clean silhouettes. A single isolated asset, centered, nothing cropped, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No text, no frame, no characters, no ground shadow.
```

### 6. El sol y la luna (3 imágenes de 1024×1024)

- `cosmos-sun.webp`: el sol que sale del eclipse en la historia y al amanecer.
- `cosmos-moon.webp`: la luna creciente de la historia, la que se lleva a Lunar.
- `menu-moon.webp`: la luna llena que hay detrás del título del menú.

```
A magical golden sun: a glowing warm disc with soft long rays fanning out, hand-painted texture, a bright cream-white core fading to gold and amber at the edge. No face. Round and centered.
```

```
A magical pearl-white crescent moon with a soft cool cyan glow and three or four tiny twinkling stars around it, hand-painted texture. No face. The crescent opens to the right.
```

```
A big full moon exactly like the one in the attached pond illustration: warm peach and cream colors, soft painted craters, a faint warm halo around it. No face, no clouds in front, nothing crossing the disc. Round and centered.
```

**Ojo con la luna llena:** que no tenga nubes ni ramas delante, porque Don Zumbón la cruza volando y tiene que verse su silueta entera.

### 7. Juncos y hojas en primer plano (2 imágenes de 1024×1536, verticales)

- `front-left.webp`: plantas para la esquina de abajo a la izquierda.
- `front-right.webp`: plantas para la esquina de abajo a la derecha.

```
A cluster of foreground pond plants for the bottom-left corner of the screen: three or four tall cattail reeds with brown seed heads, two long blade-shaped leaves and one big rounded leaf, all rooted at the bottom edge of the image and leaning gently toward the right. Very close to the camera, dark silhouettes with a thin rim light of warm moonlight on the edges and a few tiny dew drops glowing like fireflies. The plants touch the bottom edge of the image; the top part of the image stays empty.
```

```
A cluster of foreground pond plants for the bottom-right corner of the screen: two tall cattail reeds, a curled fern frond and a big broad lily leaf standing up on its stem, all rooted at the bottom edge of the image and leaning gently toward the left. Very close to the camera, dark silhouettes with a thin rim light of warm moonlight on the edges. The plants touch the bottom edge of the image; the top part of the image stays empty.
```

**Para que se mezan:** que salgan de abajo y no toquen los lados ni la parte de arriba de la imagen. El juego las inclina un poco desde la base, cada una a su ritmo, y las mueve más despacio que el fondo para dar profundidad. Irían por detrás de los botones, así que no tapan los controles.

### 8. Flores de loto (3 imágenes de 1024×1024, la misma flor)

- `lotus-closed.webp`: capullo cerrado.
- `lotus-half.webp`: medio abierta.
- `lotus-open.webp`: abierta, brillando.

```
A single pink lotus flower like the ones in the attached pond illustration, floating on the water on a small round lily leaf, seen from the side and slightly from above. Stage 1 of 3: a closed bud, petals tightly wrapped, pointing up, pink with lighter tips.
```

```
The same pink lotus flower on the same small lily leaf, same size, same camera and same position in the image. Stage 2 of 3: half open, the outer petals curving outward, a warm golden glow starting to show in the center.
```

```
The same pink lotus flower on the same small lily leaf, same size, same camera and same position in the image. Stage 3 of 3: fully open, petals spread wide, a glowing golden-yellow center with soft light and a few floating sparkles.
```

**Las tres, iguales salvo los pétalos:** misma flor, mismo tamaño y misma posición dentro de la imagen, para poder pasar de una a otra sin que salte.

## Quinta tanda: el prólogo y el epílogo

**El epílogo (C y D) está en el juego** (`film.mjs`). El prólogo (A y B) está retirado por ahora: JUGAR va directo a la partida. Sus viñetas siguen en `assets/` para cuando se rehaga la historia. Para volver a prepararlas, ejecuta `python3 tools/montar_cine.py CARPETA` con las 4 viñetas: las deja a 1024×1536 en `assets/` (unos 900 KB en total). Si cambias una, sube la versión `?v=cine-…` en `film.mjs` y `sw.js`.

- **Formato:** vertical, 1024×1536 (2:3) y **con fondo**, porque cada viñeta es una escena entera.
- **Encuadre:** lo importante, en el centro. En iPhones estrechos se ve algo menos de las tres cuartas partes del ancho.
- **Referencias:** las que indica cada viñeta, en `assets/`.
- **Nombres de archivo:** `cine-1-zumbon-llega.png`, `cine-2-ranas.png`, `cine-3-fiesta.png` y `cine-4-zumbon-se-va.png`.

### Estilo de viñeta (pegar delante de cada prompt de esta tanda)

```
Cinematic key art for a mobile game cutscene: glossy 3D cartoon characters in painterly fantasy scenery, in the exact style, palette and lighting of the attached references: deep teal and blue night pond, warm moonlight, soft magical glow, crisp clean silhouettes. Vertical 2:3 composition, full scene with background, main characters inside the central two-thirds of the width, nothing important near the left and right edges. No text, no speech bubbles, no frame, no logos.
```

### A. Don Zumbón llega (`royal-beetle.webp`, `enemies-v3.png` y `pond.webp`)

```
The royal beetle king from the attached reference (purple armored beetle with a golden crescent horn and a small golden crown) standing on a mossy rock at the edge of a night pond under a full moon, pointing forward with one front leg and a smug villain grin. Behind and above him, his buzzing army flies toward the pond: mosquitoes, wasps and small armored beetles from the attached reference, silhouetted against the moonlit sky. Low camera angle: the king looks big and bossy, the pond below looks small and peaceful.
```

### B. Las dos ranas de barrio (`hero.webp` y `pond.webp`)

```
The two cheerful green frogs from the attached reference, each holding a short silver sword, standing back to back on a big lily pad in the middle of the night pond, swords raised, facing a swarm of mosquitoes and wasps approaching in the distant sky. Brave, determined expressions with a hint of humor, the full moon behind them, small ripples and glowing fireflies around. Camera slightly low, heroic.
```

### C. La charca celebra (`solar.webp`, `lunar.webp`, `eclipse-crown.webp` y `pond.webp`)

```
Sunrise over the pond from the attached reference, golden morning light, pink lotus flowers open. Solar (stocky olive-green toad with golden armor, orange cape and a broad golden sword) and Lunar (slender bright-green frog with silver armor, a blue scarf and a glowing cyan katana), from the attached references, are lifted in triumph on the shoulders of a crowd of small happy pond frogs standing on lily pads. Together they raise the golden crown from the attached reference to the sky. Flying petals and water droplets, fish jumping, dragonflies, pure joy.
```

### D. Don Zumbón se va (`royal-beetle.webp` y `pond.webp`)

```
Funny ending gag: the royal beetle from the attached reference, now small and without his crown, soaking wet with a water drop hanging from his horn, flying away grumpily across the sunrise sky over the pond with puffed cheeks, a few dizzy mosquitoes following him in disarray. Seen from a distance, small in the frame, with the bright morning sky and the peaceful pond filling most of the image.
```

## Cómo se usan en el juego

- **Tiras 1 y 2:** ya no hace falta inclinar la cabeza por código. Solo se añade un pequeño giro en la estocada y en la recuperación.
- **7 y 8, golpeadas:** cuando fallas, en cuanto las alcanza la onda (o cae el cuerno del picado) retroceden hacia fuera con esta pose; al final vuelven a la guardia con la recuperación.
- **9 y 10, victoria:** con el estallido de Don Zumbón alzan las armas y dan un saltito; la corona vuela hacia ellas y cae entre las dos.
- **11, Don Zumbón golpeado:** sustituye a su dibujo durante un instante cada vez que le devolvéis la onda o frenáis el picado, con el destello de siempre, y sigue aleteando.
- **12, Don Zumbón derrotado:** en el golpe final, desde que se pone al rojo blanco hasta que cae al agua. La corona sigue en su cabeza, torcida, hasta que estalla y sale volando hacia ellas.
- **5, Don Zumbón renace:** en la historia, desde que sale del caparazón hasta que se funde en la noche, ruge con los brazos abiertos mientras abre las alas. En el combate vuelve a su postura de siempre.
- **Viñetas A–D:** el epílogo (C y D) sale al vencer al Eclipse, antes de la tarjeta de puntos, y se puede saltar. El prólogo (A y B) está retirado por ahora. Lo comprueba `tests/cinematicas.test.mjs`.
- **6, el sol y la luna:** en la historia del Eclipse, el sol y la luna creciente salen del eclipse y lanzan su luz a cada rana; el sol gira despacio. Al amanecer, tras vencer, el sol pintado asoma por detrás de la luna. La luna llena está detrás del título del menú y Don Zumbón la cruza como silueta. Si un dibujo no carga, el juego usa los discos de antes, pintados por código.
- **7, juncos y hojas:** en las esquinas de abajo, en el menú, las oleadas y el primer duelo, por detrás de los botones. Se doblan desde la base con el viento, más con lluvia y tormenta, y están un poco oscurecidos para encajar en la noche. Al pulsar JUGAR se abren más deprisa que el fondo. En el Eclipse no salen.
- **8, flores de loto:** cuatro alrededor del nenúfar. En el menú, abiertas; en la primera oleada, a medias, y desde la segunda, abiertas. Con la lluvia se cierran a medias y con la tormenta (la última oleada y Don Zumbón), del todo. Al amanecer, tras vencer, aparecen y se abren. Cada una va a su ritmo. Lo comprueba `tests/ambiente.test.mjs`.
- **3 y 4, la historia:**
  1. Las ranas quedan tumbadas, con la cabeza hacia fuera.
  2. Cuando salen el sol y la luna, se arrodillan de cara a su compañera.
  3. Se elevan teñidas de oro (Solar) y de azul (Lunar).
