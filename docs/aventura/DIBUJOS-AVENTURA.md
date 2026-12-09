# Aventura vista desde arriba: dibujos que faltan y sus prompts

El Capítulo I ya se puede jugar de principio a fin. Para algunas acciones usa dibujos de los pilotos anteriores como sustitutos:

| Acción | Dibujo que usa ahora | Problema |
|---|---|---|
| Espadazo de lado | `solar-skill` / `lunar-skill` | No es un tajo. Hacia arriba y hacia abajo ya usa los tajos nuevos (`img/*-tajo-*`) |
| Escudo de Solar | `solar-brace`, con el escudo pintado por el código | En el dibujo no hay escudo |
| Empujar | `solar-grip` | Solo de perfil |
| Levantar un objeto | `solar-apex` / `lunar-carry` | No muestra la pose de enseñar el objeto |
| Caminar de frente y de espaldas | `walk-front` / `walk-back` | Se ven en tres cuartos, no de frente ni de espaldas |
| La Avispa del Molino | Vuelo, mareo y derrota con `aventura/a/avispa.webp`. Al apuntar, en picado y clavada usa `img/avispa-*` | Mareo y derrota se hacen inclinando el dibujo de vuelo |
| Renacuajos (Pecas y Bruma), llave | Dibujados por el código | Funcionan, pero se pueden mejorar (los árboles, los cofres y el molino ya están pintados) |

Las listas están ordenadas por lo que más se notaría en el juego.

## Cómo generarlos

- **Una pose por imagen**, a 1024×1024 o más. Fondo transparente o, si no se puede, verde croma liso `#00ff00`. Yo las recorto y las monto.
- **Adjunta siempre las referencias** para que el personaje sea el mismo:
  - Solar: `aventura/a/solar.webp`
  - Lunar: `aventura/a/lunar.webp`
  - Avispa: `aventura/a/avispa.webp`
- **Cámara de juego visto desde arriba**: algo elevada, mirando hacia abajo unos 30°. Es la misma cámara para todas las poses. Cuerpo entero, sin nada cortado.
- **Sin sombra en el suelo, sin texto y sin marco.** Las sombras, los destellos y el tinte rojo del golpe los pone el juego.
- **Tres direcciones por pose**:
  - *de lado*: mirando a la derecha; el juego la voltea para la izquierda.
  - *de frente*: hacia la cámara, cuando la rana baja por la pantalla.
  - *de espaldas*: alejándose de la cámara, cuando sube.
- Medidas finales, que monto yo: casilla de **400×350 px**, con los pies en la línea **y ≈ 334**. Las poses antiguas de `aventura/a/v2/` y `v6/` siguen esa medida, así que las nuevas se mezclan con ellas sin saltos.
- Los enemigos miran **a la izquierda**, igual que los de `aventura/img/`.

Los prompts están en inglés porque los generadores de imágenes los entienden mejor. Pega primero el estilo común y después el prompt de cada dibujo.

### Estilo común (pegar delante de cada prompt)

```
Glossy 3D cartoon game character render, same character design, colors and proportions as the attached reference image. Top-down action-adventure game sprite: camera slightly above the character looking down at about 30 degrees. Soft lighting from the top-left with a warm rim light, crisp clean edges. Full body visible, nothing cropped, centered, generous empty margin. Transparent background (or flat pure #00ff00 green if transparency is not possible). No ground shadow, no text, no frame, no extra characters, no motion blur.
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

## 1. Espadazo (6 imágenes)

Para cada rana: de lado, de frente y de espaldas. Es el momento del tajo, con la espada al final del barrido.

```
[SOLAR]. Sword slash, [DIRECTION]. The sword is at the end of a wide horizontal swing, arms extended, body twisted into the strike, cape swinging with the motion, determined face.
```

Cambia `[DIRECTION]` por:

- `side view facing right, the blade sweeping in front of the body to the right`
- `facing the camera, the blade sweeping across the front of the body toward the viewer`
- `seen from behind, walking away from the camera, the blade sweeping in front of the body away from the viewer; we see the cape and the back of the head`

Repite con `[LUNAR]`. Para Lunar, cambia «wide horizontal swing» por `fast, precise katana slash leaving the cyan blade glowing`.

## 2. Solar con el escudo de corteza (3 imágenes)

En el juego es el «ESCUDO DE CORTEZA». Con él, Solar para los golpes de frente y devuelve los aguijones.

```
[SOLAR]. Holding up a round shield made of thick tree bark with a golden rim and a small carved sun in the middle, braced behind it, knees bent, sword held low at the side, [DIRECTION].
```

Las tres direcciones:

- `side view facing right, shield in front facing right`
- `facing the camera, shield covering the chest toward the viewer`
- `seen from behind, shield raised in front, away from the viewer; we see the cape and the back of the shield arm`

Si sale bien, pide también el escudo solo (imagen 2b):

```
A round shield made of thick tree bark with a golden rim and a small carved sun in the middle, front view, game item icon.
```

## 3. Solar empujando (3 imágenes)

```
[SOLAR]. Pushing a heavy object with both hands and one shoulder, leaning hard into it, legs straining, sword on the back, [DIRECTION]. Do not draw the object being pushed.
```

Las tres direcciones:

- `side view facing right`
- `facing the camera`
- `seen from behind, walking away from the camera`

## 4. Enseñar un objeto (2 imágenes)

Es el momento de abrir un cofre: la rana mira a la cámara y levanta el objeto con las dos manos por encima de la cabeza. **Que las manos estén vacías**, porque el juego dibuja el objeto encima (corazón, llave, escudo o piedra cantora).

```
[SOLAR]. Facing the camera, proudly lifting both hands straight up above the head, palms up and open as if holding a small treasure, empty hands, big happy smile, eyes looking up at the hands.
```

Repite con `[LUNAR]`.

## 5. Caminar de frente y de espaldas, de verdad (8 imágenes)

Las poses actuales están en tres cuartos. Para cada rana hacen falta dos pasos de frente y dos de espaldas, para alternarlos.

```
[SOLAR]. Walking cycle, [STEP], [DIRECTION].
```

- `[STEP]`:
  - `left foot forward`
  - `right foot forward`
- `[DIRECTION]`:
  - `straight toward the camera`
  - `straight away from the camera, seen from behind`

## 6. La Avispa del Molino (5 imágenes)

Es la jefa del capítulo. Usa como referencia `aventura/a/avispa.webp`: una avispa simpática con gafas de aviador.

```
The wasp boss from the attached reference: a cartoon wasp with aviator goggles, glossy yellow and dark brown stripes, translucent wings. Facing left. [POSE]
```

Cambia `[POSE]` por:

1. `Hovering, wings buzzing, arms crossed, smug grin.`
2. `Diving down at an angle, body stretched, stinger pointing forward and down, goggles over the eyes, angry face.`
3. `Stinger stuck in the ground after a dive: tail planted, body tilted, wings flapping in a panic, trying to pull free.`
4. `Dizzy after being hit by its own stinger: wobbling, eyes spinning, goggles crooked, tongue out.`
5. `Defeated: sitting on the ground, wings drooping, goggles pushed up, embarrassed and apologetic smile.`

## 7. Los renacuajos Pecas y Bruma (2 imágenes)

Son los que piden ayuda dentro del molino: Pecas al principio y Bruma antes de la sala de la rueda.

```
A small cute cartoon tadpole with tiny front legs just growing, standing on its tail. [WHO]. Facing the camera, waving, worried but hopeful face.
```

- `[WHO]` para Pecas: `Light green with orange freckles on the cheeks and back`
- `[WHO]` para Bruma: `Pale blue-grey with a soft misty sheen and sleepy half-closed eyes`

## 8. Objetos (4 imágenes pequeñas)

```
Game item icon, glossy 3D cartoon, front view, centered, transparent background, no text. [ITEM]
```

`[ITEM]`:

- `A heart-shaped red berry with a small leaf on top.` (el corazón)
- `An old bronze key with a lily-pad shaped handle.` (la llave)
- `A round shield made of thick tree bark with a golden rim and a small carved sun.` (el escudo; sirve la 2b)
- `A smooth river stone glowing soft blue from inside, with spiral grooves and tiny musical notes floating around it.` (la piedra cantora)

## 9. Escenario (hecho)

Ya están en el juego los tres árboles, los dos cofres y el molino con su rueda (`aventura/img/`). Lo que sigue se queda como referencia de lo que se pidió:

- árboles redondos vistos desde arriba (3 variantes), mejor con raíces grandes como en `raices.webp`;
- un cofre cerrado y otro abierto;
- el molino de agua visto desde arriba en tres cuartos, con la rueda aparte para que pueda girarla.

Usa la misma cámara de 30° y fondo transparente. Para el escenario quita del estilo común la frase «same character design … as the attached reference image».

## Qué hago yo cuando lleguen

1. Recortar y escalar a la casilla de 400×350, con los pies en y ≈ 334.
2. Guardarlos como `.webp` en `aventura/img/`.
3. Añadirlos a `IMAGENES` en `pintor.mjs`, o a `PINTADOS` si llegan a 1024 px con su ancla, y usarlos en las acciones que ahora tiran de sustitutos.

Si una imagen llega con otra escala, la igualo para que la cabeza mida lo mismo que en las poses antiguas.
