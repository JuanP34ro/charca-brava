# Retratos de busto con expresiones: prompts

Los bustos del diálogo (`docs/aventura/DIALOGOS.md`, «Bustos»). Son **20 dibujos**: una cara para cada momento de la historia, con 5 para Solar y 5 para Lunar (mitad y mitad).

**Ya han llegado los 20 y están en el juego:**
- Los originales, en PNG de 1024 px, están en la rama privada `arte-aventura-pro` (repositorio `charca-brava-aventura`), carpeta `retratos/`.
- En `aventura/img/` hay copias en WebP de 512 px (`busto-<quien>-<cara>.webp`), unos 750 KB entre todas.
- Están registradas en `BUSTOS` (`aventura/retratos.mjs`), y cada línea del Capítulo I tiene apuntada su cara (`aventura/niveles.mjs`).
- Si un día faltara alguna, saldría la figura entera que ya hay del personaje.

Lo que sigue son los prompts con que se hicieron, por si hay que repetir alguno o hacer caras nuevas para el Capítulo II.

## Reglas para todos

- **Tamaño:** 1024×1024, con fondo transparente. Si no se puede, verde croma liso `#00ff00`.
- **Encuadre de busto:** de la cabeza a media altura del pecho. La figura se corta limpia en el borde de abajo de la imagen, porque el borde inferior queda escondido detrás de la caja de diálogo. Deja aire arriba y a los lados.
- **Mirando a la derecha:** el cuerpo y la cara giran tres cuartos hacia la derecha de quien mira, como si hablaran con alguien que está ahí. El juego le da la vuelta al dibujo cuando el personaje sale a la derecha.
- **El mismo encuadre en todas las caras de un personaje:** mismo tamaño, misma posición de la cabeza y mismo corte abajo. Así, al cambiar de cara, solo cambia la expresión.
  - Genera primero la **cara 1** de cada personaje (la de siempre).
  - Después genera las demás **adjuntando esa primera**.
- **Expresiones contenidas, de adulto:** la emoción está en los ojos, las cejas y la boca, no en muecas exageradas. El estilo sigue siendo el de siempre: 3D brillante y tierno.
- **Sin armas en la mano, sin texto, sin marco y sin sombra en el suelo.**

**Dónde dejarlos:**
- Los originales van a la rama privada `arte-aventura-pro` (repositorio `charca-brava-aventura`), carpeta `retratos/`.
- Nombre de cada archivo: `busto-<quien>-<cara>.png`, por ejemplo `busto-solar-seria.png`.
- Yo los recorto, los paso a `.webp` y los pongo en `aventura/img/`.

## Referencias para adjuntar

Están todas en el zip `referencias-retratos.zip`. Son dibujos del propio juego:

| Referencia | Dibujo del juego |
|---|---|
| `ref-solar.png` | `aventura/a/solar.webp` |
| `ref-lunar.png` | `aventura/a/lunar.webp` |
| `ref-carpa.png` | `aventura/img/carpa-asoma.webp` |
| `ref-pecas.png` | `aventura/img/pecas.webp` |
| `ref-bruma.png` | `aventura/img/bruma.webp` |
| `ref-avispa.png` | `aventura/a/avispa.webp` |
| `ref-avispa-arrepentida.png` | `aventura/img/avispa-arrepentida.webp` |

## Lista

| # | Archivo | Cara | Ejemplo de dónde sale | Adjuntar |
|---|---|---|---|---|
| 1 | `busto-solar-seria` | Seria (la de siempre) | «No oigo nada.» | `ref-solar.png` |
| 2 | `busto-solar-sonrisa` | Media sonrisa seca | «Es la distancia.» / «Lo sé.» | la 1 |
| 3 | `busto-solar-firme` | Firme, decidida | «Una puerta. Aparta, déjamelo a mí.» | la 1 |
| 4 | `busto-solar-preocupada` | Preocupada, cuidadosa | «¿Y Bruma?» / «Se lo diremos.» | la 1 |
| 5 | `busto-solar-orgullo` | Orgullo herido, mira a otro lado | «No he dicho nada.» | la 1 |
| 6 | `busto-lunar-curiosa` | Curiosa (la de siempre) | «¿Lo oyes?» | `ref-lunar.png` |
| 7 | `busto-lunar-picara` | Pícara, burlona | «Claro. A la vez. Tú sola.» | la 6 |
| 8 | `busto-lunar-entusiasmo` | Entusiasmo | «¡Primera!» | la 6 |
| 9 | `busto-lunar-miedo` | Miedo que intenta esconder | «…¿Y si no podemos?» | la 6 |
| 10 | `busto-lunar-pensativa` | Pensativa, callada | «…Segunda. Por esta vez.» | la 6 |
| 11 | `busto-carpa-serena` | Serena (la de siempre) | Las pistas | `ref-carpa.png` |
| 12 | `busto-carpa-ironica` | Irónica | «Os imaginaba más altas.» | la 11 |
| 13 | `busto-carpa-triste` | Triste, vieja | «…Porque antes yo llegaba nadando hasta allí. *Sola.*» | la 11 |
| 14 | `busto-pecas-orgulloso` | Chulito (la de siempre) | «Que conste que no estaba asustado.» | `ref-pecas.png` |
| 15 | `busto-pecas-culpa` | Culpable | «…Vine solo, para echarla yo.» | la 14 |
| 16 | `busto-bruma-timida` | Tímida, susurra (la de siempre) | «_Nadie me lo había preguntado._» | `ref-bruma.png` |
| 17 | `busto-bruma-segura` | Segura, por una vez | «Cuando baja en picado, se *clava* en el suelo.» | la 16 |
| 18 | `busto-avispa-furia` | Furia con miedo debajo (la de siempre) | «¿Quién entra en ^MI^ molino?» | `ref-avispa.png` |
| 19 | `busto-avispa-dolida` | Dolida, acusa | «¿Dónde estabais vosotras?» | la 18 |
| 20 | `busto-avispa-arrepentida` | Rendida | «Mis hermanas no llegaron al otoño.» | la 18 y `ref-avispa-arrepentida.png` |

## El texto común

Cada prompt empieza con el bloque de su personaje y termina con este cierre:

```
Bust portrait for a dialogue box: head and upper body down to the middle of the chest, the figure cut cleanly by the bottom edge of the image. Three-quarter view, body and face turned toward the viewer's right, as if talking to someone standing there. Camera at eye level. The head in the upper half of the image, generous empty margin above and at the sides. Restrained, adult expression: the emotion is in the eyes, brows and mouth, not in a cartoon grimace. Soft lighting from the top-left with a warm rim light, crisp clean edges. Transparent background (or flat pure #00ff00 green if transparency is not possible). No weapon in hand, no text, no frame, no floor shadow, no other characters.
```

Para las caras 2 en adelante de cada personaje, el prompt empieza así (y se adjunta su cara 1):

```
The same character as the attached bust, exactly the same art style, costume, colors, framing, scale and head position, only the facial expression and a little of the posture change:
```

## Solar

Bloque del personaje (caras 1 a 5):

```
Glossy 3D cartoon game character render, in exactly the same art style, shading, colors, costume and outline thickness as the attached frog. Solar: a stocky, strong green frog with golden-bronze armor, an orange cape and an olive-green headband with long tails, big amber eyes. Steady, protective, dry humor.
```

1. **`busto-solar-seria`**: `Expression: calm and serious, steady gaze toward the right, mouth closed in a straight line, brows level. Dependable, and a little tired.`
2. **`busto-solar-sonrisa`**: `Expression: a small, dry, closed-mouth half smile on one side of the mouth, eyes softened. Quiet affection she would never say out loud.`
3. **`busto-solar-firme`**: `Expression: determined. Brows lowered, jaw set, chin slightly forward, mouth closed and firm, shoulders squared.`
4. **`busto-solar-preocupada`**: `Expression: worried and caring. Inner brows raised, eyes soft, mouth slightly open, head leaning a little toward the other person.`
5. **`busto-solar-orgullo`**: `Expression: wounded pride. She looks away to the left and slightly down, away from the other person, cheeks faintly flushed, lips pressed together, one brow tense. Embarrassed, but she will not admit it.`

## Lunar

Bloque del personaje (caras 6 a 10):

```
Glossy 3D cartoon game character render, in exactly the same art style, shading, colors, costume and outline thickness as the attached frog. Lunar: a slim, agile bright-green frog with polished silver armor plates and a deep-blue scarf, big amber eyes. Quick, curious, jokes to hide her nerves.
```

6. **`busto-lunar-curiosa`**: `Expression: bright and alert, wide curious eyes looking to the right, head tilted a little, small open smile. Lively and quick.`
7. **`busto-lunar-picara`**: `Expression: a cheeky teasing grin, one eye slightly narrowed, one brow raised, chin up. She knows she has just won the argument.`
8. **`busto-lunar-entusiasmo`**: `Expression: excited. Big open-mouth smile, eyes wide and sparkling, leaning forward, shoulders up.`
9. **`busto-lunar-miedo`**: `Expression: scared but trying to hide it. Eyes wide, brows up, a tight, forced little smile, shoulders raised and stiff, one hand clutching the end of her scarf.`
10. **`busto-lunar-pensativa`**: `Expression: quiet and inward. Eyes half-lowered and turned slightly aside, the faintest sad-sweet smile, brows relaxed. The moment after something important is understood but not said.`

## Abuela Carpa

Su busto es como `carpa-asoma`: la cabeza y lo alto del lomo fuera del agua. Bloque del personaje (caras 11 a 13):

```
Glossy 3D cartoon game character render, in exactly the same art style, shading, colors and outline thickness as the attached fish. The Grandmother Carp: a very old, large, kind common carp with warm bronze and gold scales, a few pale silver scales of old age on the head, heavy eyelids over big amber eyes and two long white whiskers. Her head and the top of her back rise above the water; only the part above the water is drawn, cut along a perfectly horizontal line at the bottom edge of the image, no water, no splash.
```

11. **`busto-carpa-serena`**: `Expression: calm and wise. Heavy eyelids half closed, mouth gently closed, whiskers relaxed.`
12. **`busto-carpa-ironica`**: `Expression: dry amusement. One eyebrow raised, a crooked closed smile, eyes narrowed with humor.`
13. **`busto-carpa-triste`**: `Expression: melancholy. Eyes lowered and a little wet, brows sloping up in the middle, whiskers drooping, mouth closed. An old fish who knows she is getting old.`

Para la Carpa, en el cierre común cambia «head and upper body down to the middle of the chest» por «head and the top of her back above the water line».

## Pecas

Los renacuajos son pequeños: su «busto» es el renacuajo entero, grande en el encuadre. Bloque del personaje (caras 14 y 15):

```
Glossy 3D cartoon game character render, in exactly the same art style, shading, colors and outline thickness as the attached tadpole. Pecas: a bold little green tadpole with orange freckles, big amber eyes, tiny legs and a long tail. The whole tadpole, large in the frame, the tail curled behind him.
```

14. **`busto-pecas-orgulloso`**: `Expression: defiant and proud. Chin up, eyes half-closed in a cocky look, a crooked grin, chest puffed out. Pretending he was never scared.`
15. **`busto-pecas-culpa`**: `Expression: guilty. Eyes lowered, brows up and together, mouth small and wobbly, body shrunk, tail curled around himself.`

## Bruma

Bloque del personaje (caras 16 y 17):

```
Glossy 3D cartoon game character render, in exactly the same art style, shading, colors and outline thickness as the attached tadpole. Bruma: a quiet, pale silvery-blue, slightly translucent tadpole with big blue eyes under heavy lids. The whole tadpole, large in the frame.
```

16. **`busto-bruma-timida`**: `Expression: shy. Half turned away, eyes lowered to the side, a tiny uncertain smile, tail curled in front of her as if hiding. Speaking very quietly.`
17. **`busto-bruma-segura`**: `Expression: for once sure of herself. Facing the right, eyes open and bright, brows firm, small determined mouth, body upright.`

## La Avispa del Molino

Bloque del personaje (caras 18 a 20):

```
Glossy 3D cartoon game character render, in exactly the same art style, shading, colors, costume and outline thickness as the attached wasp. The Mill Wasp: a wasp with a brown leather aviator cap, brass goggles, big brown eyes, yellow and dark-brown stripes and translucent wings. Head, thorax and the top of the wings visible.
```

18. **`busto-avispa-furia`**: `Expression: furious and territorial, with fear underneath. Brows down hard, eyes narrowed, mouth open in a shout, antennae swept back, wings spread wide.`
19. **`busto-avispa-dolida`**: `Expression: bitter and hurt. Eyes glossy with held-back tears, brows angled up in the middle but the mouth tight and angry, antennae lowered. An accusation more than a threat.`
20. **`busto-avispa-arrepentida`**: `Expression: exhausted and defeated. Eyes lowered, a tear in the corner of one eye, goggles pushed up crooked, antennae drooping, wings folded.` Adjunta también `ref-avispa-arrepentida.png`.
