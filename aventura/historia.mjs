// Charca Brava · Aventura — la historia: prólogo y epílogo, el Cuaderno de la charca, lo que se dice jugando
// y lo que se dice al caer. Es una historia adulta (docs/aventura/HISTORIA.md): nadie dice la moraleja. Lo que se aprende
// se ve en lo que hacen, en una frase que vuelve con otro sentido o en un silencio.
// Las páginas del cuaderno no se leen: se ganan haciendo algo (cada una se desbloquea con banderas del núcleo).

const dice = (quien, texto) => ({ quien, texto });

// Colores de las luces.
const AGUA = [90, 230, 210], RAIZ = [150, 240, 110], LLUVIA = [140, 190, 255], LUZ = [255, 220, 120], LOTO = [255, 170, 190];

/**
 * Prólogo del Capítulo I: láminas pintadas a pantalla completa (cine.mjs) con un rótulo cada una.
 * La primera es una viñeta propia (docs/aventura/DIBUJOS-HISTORIA.md), con agua libre abajo para el rótulo; las demás son
 * dibujos del juego clásico. Las luces y la Corona las pone el código.
 */
export const PROLOGO = [
  {
    texto: 'Después del Eclipse guardaron la Corona en la Isla del Primer Loto. Nadie quiso hablar de lo cerca que estuvo todo de acabarse.',
    fondo: 'img/prologo-isla.webp', desde: [.5, .42, 1], hasta: [.52, .3, 1.15], dura: 16, luciernagas: 16,
    luces: [
      { x: .49, y: .15, r: .14, color: LUZ, fuerza: .3, pulso: .15 },
      { x: .52, y: .265, r: .08, color: LUZ, fuerza: .45, pulso: .3, enciende: [1, 3.5] }
    ]
  },
  {
    texto: 'La charca vive porque canta. En el molino, en las raíces, en la cascada y en la cueva, cuatro piedras cantoras mueven el agua, abren las flores y encienden las luciérnagas.',
    fondo: 'a/v5/world-map.webp', desde: [.12, .55, 1.05], hasta: [.88, .4, 1.05], dura: 18, luciernagas: 10, noche: .12,
    luces: [
      { x: .09, y: .32, r: .05, color: LUZ, canta: true, pulso: .5, enciende: [.5, 2] },
      { x: .235, y: .69, r: .05, color: AGUA, canta: true, pulso: .5, enciende: [2, 3.5] },
      { x: .52, y: .45, r: .05, color: RAIZ, canta: true, pulso: .5, enciende: [6, 7.5] },
      { x: .9, y: .6, r: .05, color: LLUVIA, canta: true, pulso: .5, enciende: [11, 12.5] }
    ]
  },
  {
    texto: 'El verano fue largo y seco. Hace tres noches, la piedra del molino se calló. La rueda se paró… y los renacuajos no volvieron a casa.',
    fondo: 'a/molino.webp', desde: [.55, .42, 1], hasta: [.72, .26, 1.3], dura: 16, noche: .3, luciernagas: 4,
    luces: [{ x: .76, y: .25, r: .11, color: AGUA, fuerza: .9, canta: true, pulso: .6, apaga: [1.5, 6] }]
  },
  {
    texto: 'En la isla, mientras todos dormían, la Corona brilló. Nadie la vio. Brillaba para alguien.',
    fondo: 'a/v5/island-storm.webp', desde: [.5, .4, 1], hasta: [.5, .28, 1.45], dura: 14, noche: .38,
    corona: { x: .5, y: .27, tam: .07, dibujo: 'img/corona.webp', enciende: [1.2, 4.5] }
  }
];

/**
 * Epílogo del Capítulo I: lo que se ha arreglado y lo que viene. Termina en la isla, para que den ganas de seguir.
 * `sonido: 'corona'` hace sonar a la Corona cuando aparece su lámina.
 */
export const EPILOGO = [
  {
    texto: 'La rueda cantó toda la noche, torcida y sin parar. Los renacuajos volvieron a casa. Pecas iba el último, despacio, para que Bruma no tuviera que correr.',
    fondo: 'img/epilogo-casa.webp', desde: [.75, .25, 1.15], hasta: [.45, .38, 1.05], dura: 15, luciernagas: 12,
    luces: [{ x: .865, y: .23, r: .08, color: AGUA, fuerza: .7, canta: true, pulso: .5, enciende: [.5, 2.5] }]
  },
  {
    texto: 'Pero la canción seguía incompleta. Bajo las Raíces Huecas, la segunda piedra callaba… y algo cavaba en la oscuridad, hacia la isla.',
    fondo: 'a/raices.webp', desde: [.5, .45, 1], hasta: [.5, .2, 1.4], dura: 16, noche: .25, polvo: true, luciernagas: 3,
    luces: [{ x: .5, y: .12, r: .1, color: RAIZ, fuerza: .5, pulso: .3, apaga: [2, 6] }]
  },
  {
    texto: 'En la isla, la Corona brilló un poco más. Ya no le bastaba con susurrar.', sonido: 'corona',
    fondo: 'a/v5/island-storm.webp', desde: [.5, .3, 1.2], hasta: [.5, .27, 1.6], dura: 12, noche: .45,
    corona: { x: .5, y: .27, tam: .07, dibujo: 'img/corona.webp', enciende: [.4, 2.5] },
    luces: [{ x: .5, y: .27, r: .3, color: [255, 150, 60], fuerza: .35, pulso: .6, enciende: [1.5, 4] }]
  }
];

/** La lámina que queda detrás de la portada y de la pantalla final. */
export const PORTADA = { fondo: 'a/v5/world-map.webp', desde: [.3, .5, 1.1], hasta: [.7, .45, 1.1], dura: 40, noche: .2, luciernagas: 14 };
export const FINAL = { fondo: 'a/v5/ending.webp', desde: [.5, .44, 1.3], hasta: [.5, .44, 1.4], centro: .25, dura: 30, luciernagas: 18,
  luces: [{ x: .55, y: .23, r: .16, color: LOTO, fuerza: .4, pulso: .25 }] };

/**
 * Cuaderno de la charca, Capítulo I: un diario de campo, no un libro de consejos. Cada página es algo concreto
 * que alguien vio o hizo, contado por quien lo vivió, sin moraleja: la conclusión la saca quien juega.
 * `si` dice cuándo se gana: una bandera del núcleo, o una función de las banderas. Entre Solar y Lunar el reparto
 * es 50/50 (las mismas páginas para cada una); la Abuela Carpa, Pecas y Bruma también tienen las suyas.
 * Los `id` no cambian (están en las partidas guardadas como `consejo:<id>`).
 */
export const CONSEJOS = [
  { id: 'la-otra', quien: 'carpa', si: 'disp:carpa', texto: 'Ese molino lo levantaron cuatro familias, piedra a piedra. Para callarlo bastó una avispa.' },
  { id: 'pedir-ayuda', quien: 'carpa', si: 'hablar:carpa', texto: 'Tres noches oyendo la rueda parada. Tres noches diciéndome que podía sola.' },
  { id: 'abrir-camino', quien: 'lunar', si: 'grupo:puente-arroyo', texto: 'Crucé la primera. Desde la otra orilla, Solar se veía muy pequeña. Pisé la losa sin pensarlo.' },
  { id: 'a-su-manera', quien: 'solar', si: 'disp:ver-molino', texto: 'Yo no salto. Empujé el tronco al agua y pasé por encima. Más despacio. Llegué igual.' },
  { id: 'caer', quien: 'lunar', si: 'cayo', texto: 'Caímos. Lo primero que dijo Solar fue por dónde no había que ir. Lo segundo: «otra vez».' },
  { id: 'ayudar', quien: 'solar', si: 'grupo:dos-losas', texto: 'Pisé una losa y luego la otra. La puerta no se movió. Lunar no se rio, y eso fue peor.' },
  { id: 'con-quien', quien: 'pecas', si: 'rescate:pecas', texto: 'Fui solo para que nadie me viera tener miedo. Bruma me siguió. A ella la atrapó.' },
  { id: 'escudo', quien: 'solar', si: 'cofre:escudo', texto: 'Un escudo de corteza. Pesa poco. Lo difícil es quedarse quieta detrás, y esperar.' },
  { id: 'otra-forma', quien: 'lunar', si: 'disp:cruza-caz', texto: 'El caz era demasiado ancho. Por una vez no salté. Miré. Había un bloque.' },
  { id: 'dilo', quien: 'bruma', si: 'rescate:bruma', texto: 'Tres noches mirando a la Avispa desde el charco. Nadie me preguntó qué había visto. Hasta hoy.' },
  { id: 'pequenos', quien: 'solar', si: b => b.has('rescate:pecas') && b.has('rescate:bruma'), texto: 'Había venido a proteger a los renacuajos. Bruma sabía cómo vencer a la Avispa. Fue al revés.' },
  { id: 'miedo', quien: 'lunar', si: 'disp:antesala', texto: 'Me temblaban las patas. Solar lo vio y no dijo nada. Se quedó a mi lado hasta que pararon.' },
  { id: 'cuidar', quien: 'solar', si: 'jefe:molino', texto: 'La Avispa tenía sed. Algo le susurró que, si el agua era suya, nunca más le faltaría.' },
  { id: 'merito', quien: 'lunar', si: 'cofre:piedra-cantora', texto: 'La rueda gira. Solar dice que fue mitad y mitad. Yo creo que me tocó un poco más. No se lo pienso decir.' }
];

/**
 * Lo que se dice jugando, sin parar el juego (un bocadillo encima de quien habla; juego.mjs decide cuándo).
 * `textos`: una lista, o una por rana. `tras`: cuando ya ha pasado algo (una bandera), lo que se dice cambia:
 * así se nota que han aprendido, sin decirlo. `una`: una sola vez en la partida; `porPelea`: una vez por pelea
 * con el jefe; `espera`: segundos antes de repetir; `prob`: no siempre se dice; `prioridad`: quién pasa delante.
 */
export const BARKS = {
  dejamelo: { quien: 'solar', textos: ['Déjamelo a mí.'], una: true, prioridad: 2 },
  'se-queda': {
    textos: { solar: ['Ve. Aquí sigo.', 'No corras.', 'Te espero aquí.'], lunar: ['No tardes, ¿eh?', 'Cuento hasta diez.', 'Me aburro…'] },
    tras: { solar: { si: 'grupo:dos-losas', textos: ['Ve. Te cubro.', 'Ve. Yo aguanto aquí.', 'Confío en tus saltos.'] }, lunar: { si: 'disp:antesala', textos: ['Aquí te espero.', 'Sin prisa.', 'Te espero. De verdad.'] } },
    prob: .35, espera: 25
  },
  atascada: { textos: { solar: ['Por ahí no paso, Lunar.'], lunar: ['¡Eh! ¿Y yo qué?'] }, espera: 20 },
  reunidas: { textos: { solar: ['Ya estoy.', 'Aquí.'], lunar: ['¡Te pillé!', 'Ya.'] }, prob: .3, espera: 30 },
  herida: { textos: { solar: ['¡Lunar!'], lunar: ['¡Solar!'] }, espera: 12, prioridad: 2 },
  ahora: { quien: 'bruma', textos: ['^¡AHORA!^'], porPelea: true, prioridad: 3 },
  'eso-es': { quien: 'solar', textos: ['¡Eso es!'], porPelea: true, prioridad: 2 },
  devuelto: { quien: 'lunar', textos: ['¡Devuelto!'], porPelea: true, prioridad: 2 },
  'te-queda': { quien: 'lunar', textos: ['Te queda bien.'], una: true, prioridad: 2 },
  mia: { quien: 'avispa', textos: ['¡Mía!', '¡^MÍA^!', '¡Fuera de mi agua!'], prob: .35, espera: 7 },
  sed: { quien: 'avispa', textos: ['¡No volveré a pasar ^sed^!'], porPelea: true, prioridad: 3 },
  asustada: { quien: 'lunar', textos: ['Solar… está *asustada*.'], porPelea: true, prioridad: 2 },
  tuya: { quien: 'solar', textos: ['Lunar. *Tuya.*'], porPelea: true, prioridad: 3 },
  // La acequia crecida baja: Lunar la ve irse desde la pasarela; después le toca a Solar (el tronco).
  'se-va': { quien: 'lunar', textos: ['¡Mira cómo se va!'], una: true, prioridad: 3 },
  'me-toca': { quien: 'solar', textos: ['Ahora me toca a mí.'], una: true, prioridad: 2 },
  // Al volver a cantar la rueda, en el patio: lo contrario del principio («¿Lo oyes?» «No oigo nada.»).
  'la-oyes': { quien: 'lunar', textos: ['¿La oyes?'], una: true, prioridad: 2 },
  'la-oigo': { quien: 'solar', textos: ['La oigo.'], una: true, prioridad: 2 }
};

const cumple = (c, banderas) => typeof c.si === 'function' ? c.si(banderas) : banderas.has(c.si);

/** Consejos que ya se han ganado pero aún no están apuntados en el cuaderno (bandera `consejo:<id>`). */
export function consejosNuevos(banderas) {
  return CONSEJOS.filter(c => !banderas.has('consejo:' + c.id) && cumple(c, banderas));
}

/** Los consejos apuntados, en el orden del cuaderno. */
export function cuaderno(banderas) {
  return CONSEJOS.map(c => ({ ...c, tiene: banderas.has('consejo:' + c.id) }));
}

/**
 * Al caer: qué os ha pillado y cómo evitarlo. Una pista concreta, nunca «has perdido» a secas.
 * `mas` es una ayuda más clara para quien lleva ya varios intentos en el mismo sitio.
 */
export const PISTAS = {
  mosquito: { texto: 'Los mosquitos brillan justo antes de lanzarse. Cuando veas el destello, apártate y dales al pasar.', mas: 'Si son muchos, retrocede hasta un paso estrecho: así llegan de uno en uno.' },
  escarabajo: { texto: 'El escarabajo embiste en línea recta. Échate a un lado y dale por detrás, que de frente su caparazón lo para todo.', mas: 'Con Solar y el escudo, si te embiste de frente se queda aturdido. Entonces es vuestro.' },
  avispa: { texto: 'La avispa marca a quién va a picar antes de bajar. Muévete cuando se lance y dale mientras se recupera.' },
  pez: { texto: 'El pez solo se deja dar cuando asoma. Espera a que saque la cabeza.' },
  barro: { texto: 'El barro del pez se esquiva moviéndose de lado. Y con el escudo de Solar, se le devuelve.', mas: 'Solar, quieta y con el escudo mirando al pez: el barro vuelve a quien lo tiró.' },
  saltamontes: { texto: 'Mira la marca del suelo: ahí caerá el saltamontes. Apártate y dale cuando se quede quieto, que entonces recibe el doble.' },
  caracol: { texto: 'La espada no puede con la concha. Dale la vuelta con un remolino, o saltando encima con Lunar.' },
  jefe: { texto: 'Cuando la Avispa baja en picado, se queda clavada un momento. Ahí es cuando se le puede dar.', mas: 'Cuando se clave, cambia a Lunar y sáltale encima: se queda mareada y tenéis más tiempo para darle.' },
  aguijon: { texto: 'Los aguijones se pueden devolver: Solar, quieta, con el escudo mirando hacia ellos.', mas: 'Cambia a Solar cuando la Avispa se enfade. Con el escudo, sus aguijones la dejan mareada.' },
  agua: { texto: 'Solar no sabe nadar. Para cruzar el agua necesita un puente, un tronco… o que Lunar le abra el camino.' },
  otro: { texto: 'Mirad cómo ataca antes de lanzaros. Luego, otra vez.' }
};

/** Lo que dicen las ranas al caer, según cuántas veces van en el mismo sitio. Sin sermones: humor de quien duele. */
const ANIMO = [
  [dice('lunar', 'Croac.'), dice('solar', 'Ya sabemos por dónde no.')],
  [dice('solar', 'Otra vez al suelo.'), dice('lunar', 'Esta vez la he visto venir. Casi.')],
  [dice('lunar', 'Me duele hasta el orgullo.'), dice('solar', 'Eso se cura. Arriba.')]
];

/** Las líneas de la pantalla de caer: ánimo, la pista de lo que os ha pillado y, a partir del tercer intento, más ayuda. */
export function alCaer(causa, intento = 1) {
  const pista = PISTAS[causa] ?? PISTAS.otro;
  const animo = ANIMO[Math.min(intento, ANIMO.length) - 1];
  const quien = animo[1].quien === 'solar' ? 'lunar' : 'solar';
  const lineas = [...animo, dice(quien, pista.texto)];
  if (intento >= 3 && pista.mas) lineas.push(dice(quien === 'solar' ? 'lunar' : 'solar', pista.mas));
  return lineas;
}
