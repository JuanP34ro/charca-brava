// Charca Brava · Aventura — pintor del mundo (canvas 2D).
// El suelo de cada nivel se pinta una vez en un lienzo aparte; cada fotograma solo se dibuja
// el agua animada, las cosas y los personajes ordenados por altura, la luz y los efectos.
// Sin shadowBlur ni ctx.filter: en iPhone cuestan demasiado.

import { SUELO, RANAS, VOLTERETA, AVISOS, REMOLINO, RUEDA, barridoRemolino } from './nucleo.mjs';
import { BICHOS, pintarBichos } from './bichos.mjs';
import { lienzo, azar, pintarSuelo, pintarCosas, pintarLechoSeco, decorar, LUCES_MOLINO } from './escenario.mjs';

export { lienzo, azar };

const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// Safari anterior a la 16 no tiene roundRect.
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(typeof r === 'number' ? r : r?.[0] ?? 0, w / 2, h / 2);
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}

/** Reduce una imagen grande a medidas pequeñas por mitades (más nítido que de golpe). */
function escalar(img, w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  let src = img, sw = img.width, sh = img.height;
  while (sw / 2 >= w * 1.15 && sh / 2 >= h * 1.15) {
    const c = lienzo(sw / 2, sh / 2), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
    src = c; sw = c.width; sh = c.height;
  }
  const c = lienzo(w, h), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  return c;
}

/** Silueta de un color (destello al recibir un golpe). */
function silueta(src, color = '#fff') {
  const c = lienzo(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Tiñe un dibujo con el tono del anochecer (multiplica el color sin tocar la transparencia). */
function anochecer(src, color) {
  const c = lienzo(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0);
  return c;
}

/** Rayo de luz que baja del techo (se dibuja sumando luz). */
function rayo(w, h) {
  const c = lienzo(w, h), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,220,150,0)'); gr.addColorStop(.15, 'rgba(255,220,150,.8)'); gr.addColorStop(.6, 'rgba(255,210,140,.3)'); gr.addColorStop(1, 'rgba(255,210,140,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(w * .38, 0); g.lineTo(w * .62, 0); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
  // Bordes suaves: borrar hacia los lados.
  g.globalCompositeOperation = 'destination-out';
  const lado = g.createLinearGradient(0, 0, w, 0);
  lado.addColorStop(0, 'rgba(0,0,0,1)'); lado.addColorStop(.4, 'rgba(0,0,0,.2)'); lado.addColorStop(.5, 'rgba(0,0,0,0)'); lado.addColorStop(.6, 'rgba(0,0,0,.2)'); lado.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = lado; g.fillRect(0, 0, w, h);
  return c;
}

function brillo(r, color) {
  const c = lienzo(r * 2, r * 2), g = c.getContext('2d');
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, color.replace('A', '1'));
  gr.addColorStop(.35, color.replace('A', '.45'));
  gr.addColorStop(1, color.replace('A', '0'));
  g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
  return c;
}

// Poses de las ranas: [archivo, se dibuja mirando a la derecha].
export const IMAGENES = {
  'solar-a': 'a/v2/solar-walk-a.webp', 'solar-b': 'a/v2/solar-walk-b.webp',
  'solar-frente-a': 'a/v6/solar-walk-front-a.webp', 'solar-frente-b': 'a/v6/solar-walk-front-b.webp',
  'solar-espalda-a': 'a/v6/solar-walk-back-a.webp', 'solar-espalda-b': 'a/v6/solar-walk-back-b.webp',
  'solar-golpe': 'a/v2/solar-skill.webp', 'solar-herida': 'a/v2/solar-hurt.webp', 'solar-escudo': 'a/v6/solar-brace.webp',
  'solar-empuja': 'a/v6/solar-grip.webp', 'solar-trofeo': 'a/v2/solar-apex.webp', 'solar-agacha': 'a/v2/solar-crouch.webp',
  'lunar-a': 'a/v2/lunar-walk-a.webp', 'lunar-b': 'a/v2/lunar-walk-b.webp',
  'lunar-frente-a': 'a/v6/lunar-walk-front-a.webp', 'lunar-frente-b': 'a/v6/lunar-walk-front-b.webp',
  'lunar-espalda-a': 'a/v6/lunar-walk-back-a.webp', 'lunar-espalda-b': 'a/v6/lunar-walk-back-b.webp',
  'lunar-golpe': 'a/v2/lunar-skill.webp', 'lunar-herida': 'a/v2/lunar-hurt.webp', 'lunar-trofeo': 'a/v6/lunar-carry.webp',
  'lunar-impulso': 'a/v8/lunar-impulso.webp', 'lunar-vuelo': 'a/v8/lunar-vuelo.webp', 'lunar-aterriza': 'a/v8/lunar-aterrizaje.webp',
  'lunar-agacha': 'a/v2/lunar-crouch.webp',
  mosquito: 'img/mosquito.webp', escarabajo: 'img/escarabajo.webp', avispa: 'img/avispa.webp',
  jefe: 'a/avispa.webp',
  // Escenario pintado (de los pilotos y del clásico).
  hoja: 'a/hoja.webp', loto0: 'a/lotus-open.webp', loto1: 'a/lotus-half.webp', loto2: 'a/lotus-closed.webp',
  tronco: 'a/v4/log.webp', juncos: 'img/juncos.webp'
};
// Tamaño del decorado pintado, en casillas [ancho, alto].
const DECORADO = { hoja: [1.32, .66], loto0: [.7, .7], loto1: [.7, .7], loto2: [.7, .7], tronco: [1.3, .5], juncos: [1.02, 1.5] };

// Dibujos cuadrados de Aventura Pro (1024 px; los de la fase 1, 512). Son opcionales: si alguno no carga,
// se usa el dibujo de antes. [ruta, lado del dibujo en casillas, ancla x, ancla y]. El ancla es el punto
// que se apoya en el suelo (los pies, el aguijón, las raíces, la base del cofre, la línea del agua);
// el tamaño iguala la cabeza con las poses de andar (de lado, un 7 % menos: si no, al estirarse la
// rana parece hincharse) y, en cada bicho, el cuerpo o la concha entre sus poses.
const R = 'img/';
export const PINTADOS = {
  // Tajo en tres tiempos: prepara (antes de que la espada pueda dar), tajo (mientras da) y remata (después).
  'solar-prepara-lado': [R + 'solar-prepara-lado.webp', 2.28, .603, .894],
  'solar-prepara-frente': [R + 'solar-prepara-frente.webp', 1.905, .494, .976],
  'solar-prepara-espalda': [R + 'solar-prepara-espalda.webp', 1.823, .405, .972],
  'solar-tajo-lado': [R + 'solar-tajo-lado.webp', 2.378, .415, .793],
  'solar-tajo-frente': [R + 'solar-tajo-frente.webp', 1.796, .494, .941],
  'solar-tajo-espalda': [R + 'solar-tajo-espalda.webp', 1.823, .361, .872],
  'solar-remata-lado': [R + 'solar-remata-lado.webp', 2.378, .454, .791],
  'solar-remata-frente': [R + 'solar-remata-frente.webp', 1.959, .438, .853],
  'solar-remata-espalda': [R + 'solar-remata-espalda.webp', 1.823, .459, .859],
  'lunar-prepara-lado': [R + 'lunar-prepara-lado.webp', 1.807, .588, .918],
  'lunar-prepara-frente': [R + 'lunar-prepara-frente.webp', 1.719, .489, .898],
  'lunar-prepara-espalda': [R + 'lunar-prepara-espalda.webp', 2.109, .459, .938],
  'lunar-tajo-lado': [R + 'lunar-tajo-lado.webp', 2.328, .361, .736],
  'lunar-tajo-frente': [R + 'lunar-tajo-frente.webp', 1.724, .503, .899],
  'lunar-tajo-espalda': [R + 'lunar-tajo-espalda.webp', 2.073, .42, .866],
  'lunar-remata-lado': [R + 'lunar-remata-lado.webp', 2.338, .407, .737],
  'lunar-remata-frente': [R + 'lunar-remata-frente.webp', 1.729, .489, .892],
  'lunar-remata-espalda': [R + 'lunar-remata-espalda.webp', 2.125, .419, .884],
  // Cargar el remolino (la espada atrás) y el remolino (la espada extendida, de lado; de frente y de espaldas, el tajo).
  'solar-carga-lado': [R + 'solar-carga-lado.webp', 2.177, .68, .824],
  'solar-carga-frente': [R + 'solar-carga-frente.webp', 1.877, .488, .971],
  'solar-carga-espalda': [R + 'solar-carga-espalda.webp', 1.796, .391, .864],
  'solar-remolino': [R + 'solar-remolino.webp', 2.481, .446, .819],
  'lunar-carga-lado': [R + 'lunar-carga-lado.webp', 1.963, .658, .768],
  'lunar-carga-frente': [R + 'lunar-carga-frente.webp', 1.765, .53, .967],
  'lunar-carga-espalda': [R + 'lunar-carga-espalda.webp', 1.818, .526, .904],
  'lunar-remolino': [R + 'lunar-remolino.webp', 2.328, .356, .785],
  // Paso intermedio al andar (a, paso, b, paso). Lo que apoya es el pie que no se levanta.
  'solar-paso-lado': [R + 'solar-paso-lado.webp', 2.16, .507, .84],
  'solar-paso-frente': [R + 'solar-paso-frente.webp', 2.068, .503, .846],
  'solar-paso-espalda': [R + 'solar-paso-espalda.webp', 2.013, .509, .849],
  'lunar-paso-lado': [R + 'lunar-paso-lado.webp', 1.807, .51, .889],
  'lunar-paso-frente': [R + 'lunar-paso-frente.webp', 1.693, .501, .898],
  'lunar-paso-espalda': [R + 'lunar-paso-espalda.webp', 2.109, .499, .846],
  // Voltereta: el ancla es el centro de la bola, que gira alrededor de él (véase BOLA).
  'solar-voltereta': [R + 'solar-voltereta.webp', 1.6, .5, .537],
  // Bichos de la fase 1 (miran a la izquierda). Pez: el ancla es la línea del agua.
  pez: [R + 'pez.webp', 1.335, .5, .79], 'pez-escupe': [R + 'pez-escupe.webp', 1.335, .5, .79],
  saltamontes: [R + 'saltamontes.webp', 1.6, .52, .817],
  'saltamontes-agacha': [R + 'saltamontes-agacha.webp', 1.52, .52, .79],
  'saltamontes-vuela': [R + 'saltamontes-vuela.webp', 1.6, .5, .78],
  // La concha mide lo mismo en las tres poses (escondido, el dibujo viene más grande).
  caracol: [R + 'caracol.webp', 1.48, .55, .797],
  'caracol-concha': [R + 'caracol-concha.webp', 1.09, .475, .83],
  'caracol-volteado': [R + 'caracol-volteado.webp', 1.31, .552, .853],
  'jefe-prepara': [R + 'avispa-prepara.webp', 2.7, .49, .725],
  'jefe-picado': [R + 'avispa-picado.webp', 2.6, .142, .959],
  'jefe-clavada': [R + 'avispa-clavada.webp', 2.9, .479, .962],
  arbol1: [R + 'arbol-1.webp', 2.4, .5, .9], arbol2: [R + 'arbol-2.webp', 2.4, .47, .9], arbol3: [R + 'arbol-3.webp', 2.4, .47, .9],
  cofre: [R + 'cofre-cerrado.webp', 1.73, .5, .964], cofreAbierto: [R + 'cofre-abierto.webp', 1.73, .5, .964],
  molino: [R + 'molino.webp', 6.0 / 951 * 1024, .3975, .884],
  rueda: [R + 'molino-rueda.webp', 2.3 / 944 * 1024, .5, .51],
  // Personajes de la historia. La carpa bajo el agua se ve desde arriba (ancla en el centro); al asomarse, el ancla
  // es la línea del agua. Pecas y Bruma, con el ancla en los pies; las piedras, en el centro.
  carpa: [R + 'carpa.webp', 2.4, .493, .497],
  'carpa-asoma': [R + 'carpa-asoma.webp', 2.1, .497, .789],
  pecas: [R + 'pecas.webp', 1.1, .47, .827],
  bruma: [R + 'bruma.webp', 1.05, .49, .832],
  'piedra-cantora': [R + 'piedra-cantora.webp', 1, .493, .496],
  'piedra-callada': [R + 'piedra-callada.webp', 1, .494, .521],
  'avispa-arrepentida': [R + 'avispa-arrepentida.webp', 2.1, .5, .849]
};
// La boca de la carpa pintada, desde el ancla (fracción del dibujo): de ahí salen las ondas y las burbujas.
const BOCA_CARPA = .47;
// Las piedras pintadas, ya escaladas, para dibujarObjeto (la del cofre y la del diálogo).
const PIEDRAS = {};
// El molino pintado, en píxeles del original: puerta (centro, umbral), encaje del eje y ventanas encendidas.
const MOLINO = { puerta: [407, 905], eje: [816, 747], ventanas: [[396, 407, .8], [240, 693, 1], [580, 693, 1]], puertaX: [340, 480], hueco: .7 };
// Al picar, la Avispa pasa de apoyarse en el cuerpo a apoyarse en el aguijón (así no da un salto).
const PICADO_DESDE = [.52, .8];
// Altura de cada personaje en casillas (el dibujo entero, no solo el cuerpo).
const ALTO_RANA = { solar: 1.86, lunar: 1.78 };
// La bola de la voltereta pintada: radio en casillas (el centro va a esa altura para que ruede sobre el suelo).
const BOLA = { radio: 368 / 1024 * 1.6 };
// Ciclo de andar: cuatro dibujos (a, paso, b, paso) cada CICLO casillas andadas.
const CICLO = .84;
// Dónde está la hoja de la espada en cada dibujo de cargar (fracción del dibujo): ahí brilla la carga.
const HOJA_CARGA = {
  'solar-carga-lado': [.149, .564], 'solar-carga-frente': [.477, .116], 'solar-carga-espalda': [.845, .593],
  'lunar-carga-lado': [.208, .529], 'lunar-carga-frente': [.763, .178], 'lunar-carga-espalda': [.168, .573]
};
const ENEMIGO = {
  mosquito: { alto: .95, ancho: 300 / 287, mira: -1 },
  escarabajo: { alto: .95, ancho: 300 / 231, mira: -1 },
  avispa: { alto: 1.05, ancho: 300 / 281, mira: -1 },
  jefe: { alto: 2.3, ancho: 532 / 499, mira: -1 },
  ...BICHOS // pez, saltamontes y caracol (dibujados con código en bichos.mjs)
};

export class Pintor {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.img = {};
    this.spr = {};
    this.nivel = null;
    this.tile = 40; this.dpr = 1;
  }

  async cargar(base = '') {
    const una = (ruta, ok, mal) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => ok(im);
      im.onerror = () => mal(new Error('No carga ' + ruta));
      im.src = base + ruta;
    };
    this.pintados = {};
    await Promise.all([
      ...Object.entries(IMAGENES).map(([k, ruta]) => new Promise((ok, mal) => una(ruta, im => { this.img[k] = im; ok(); }, mal))),
      // Los dibujos nuevos no paran el juego: si uno falla, queda el de antes.
      ...Object.entries(PINTADOS).map(([k, [ruta]]) => new Promise(ok => una(ruta, im => { this.pintados[k] = im; ok(); }, e => { console.warn(e.message); ok(); })))
    ]);
    this.spr.listo = false; // rehacer los dibujos escalados con las imágenes ya cargadas
  }

  /** Ajusta el tamaño de casilla a la pantalla y rehace los dibujos escalados. */
  medir(w, h, dpr) {
    this.ancho = w; this.alto = h;
    this.dpr = dpr = clamp(dpr, 1, 2);
    const tile = clamp(Math.round(Math.min(w / 9.2, h / 13.5)), 28, 60);
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    if (tile !== this.tile || !this.spr.listo || this.spr.dpr !== dpr) {
      this.tile = tile;
      this.prepararSprites();
      if (this.nivel) this.nivel.sucio = true;
    }
    this.vistaW = w / tile; this.vistaH = h / tile;
  }

  prepararSprites() {
    const S = this.tile * this.dpr;
    this.S = S;
    const spr = this.spr = { listo: true, dpr: this.dpr };
    for (const [k, im] of Object.entries(this.img)) {
      if (!im) continue;
      if (DECORADO[k]) { spr[k] = escalar(im, DECORADO[k][0] * S, DECORADO[k][1] * S); continue; }
      const rana = k.startsWith('solar') ? 'solar' : k.startsWith('lunar') ? 'lunar' : null;
      let alto, ancho;
      if (rana) { alto = ALTO_RANA[rana] * S; ancho = alto * 400 / 350; }
      else { const e = ENEMIGO[k]; alto = e.alto * S; ancho = alto * e.ancho; }
      const c = escalar(im, ancho, alto);
      spr[k] = c; spr[k + ':blanco'] = silueta(c);
      if (k === 'jefe') spr['jefe:rojo'] = silueta(c, 'rgba(255,90,40,1)');
    }
    // Brillos (luciérnagas, antorchas, luz de las ranas).
    spr.luzAmarilla = brillo(Math.round(S * .9), 'rgba(255,226,120,A)');
    spr.luzNaranja = brillo(Math.round(S * 1.2), 'rgba(255,150,60,A)');
    spr.luzBlanca = brillo(Math.round(S * 1.6), 'rgba(255,255,255,A)');
    spr.luzCian = brillo(Math.round(S * .9), 'rgba(140,230,255,A)');
    spr.luzRoja = brillo(Math.round(S * 1.1), 'rgba(255,70,50,A)');
    spr.luzRosa = brillo(Math.round(S * .8), 'rgba(255,120,190,A)');
    spr.rayo = rayo(Math.round(S * 1.4), Math.round(S * 3.2));
    // El tronco pintado, girado para cuando flota en la acequia.
    if (spr.tronco) {
      const c = lienzo(spr.tronco.height, spr.tronco.width), q = c.getContext('2d');
      q.translate(c.width / 2, c.height / 2); q.rotate(Math.PI / 2); q.drawImage(spr.tronco, -spr.tronco.width / 2, -spr.tronco.height / 2);
      spr.troncoV = c;
    }
    // Dibujos de Aventura Pro. Los de escenario llevan un poco del tono del anochecer, como el suelo.
    for (const [k, im] of Object.entries(this.pintados ?? {})) {
      const lado = PINTADOS[k][1] * S;
      let c = escalar(im, lado, lado);
      if (/^(arbol|cofre|molino|rueda)/.test(k)) c = anochecer(c, k.startsWith('arbol') ? '#d3d7ec' : '#e2e2ee');
      spr[k] = c;
      if (k.includes('tajo') || k.startsWith('jefe-') || BICHOS[k.split('-')[0]]) spr[k + ':blanco'] = silueta(c);
      if (k.startsWith('jefe-')) spr[k + ':rojo'] = silueta(c, 'rgba(255,90,40,1)');
    }
    if (spr.rueda) spr.ruedaFondo = silueta(spr.rueda, 'rgba(26,16,9,1)');
    // La carpa bajo el agua lleva encima el tono del agua; las piedras se guardan para dibujarObjeto.
    if (spr.carpa) spr['carpa:agua'] = silueta(spr.carpa, 'rgba(34,84,96,.45)');
    for (const k of ['piedra-cantora', 'piedra-callada']) PIEDRAS[k] = spr[k] ?? null;
    // Bichos de la fase 1 dibujados con código: solo las poses cuyo dibujo pintado no ha cargado.
    for (const [k, c] of Object.entries(pintarBichos(S))) if (!spr[k]) { spr[k] = c; spr[k + ':blanco'] = silueta(c); }
    // Cosas del mundo, pintadas una vez.
    this.cosas = pintarCosas(S);
  }

  // ───────────────────────── suelo del nivel ─────────────────────────
  prepararNivel(av) {
    const id = av.nivelId;
    const mazmorra = Boolean(av.nivel.oscuro);
    // El lienzo del suelo no pasa de ~8 Mpx (límite cómodo para Safari en iPhone).
    let S = this.S;
    while (av.ancho * S * av.alto * S > 8e6 || av.ancho * S > 4096 || av.alto * S > 4096) S *= .85;
    S = Math.floor(S);
    const suelo = lienzo(av.ancho * S, av.alto * S);
    const g = suelo.getContext('2d');
    const semilla = id.length * 977 + av.ancho * 31 + av.alto, rnd = azar(semilla);
    // Los árboles rodeados de árboles se pintan en el suelo como bosque continuo; los demás, como dibujos sueltos.
    const W = av.ancho, enArbol = new Set(av.cosas.filter(c => c.tipo === 'arbol').map(c => c.ty * W + c.tx));
    const esArbol = (x, y) => !av.dentro(x, y) || enArbol.has(y * W + x);
    const interiores = new Set();
    for (const i of enArbol) {
      const x = i % W, y = (i / W) | 0;
      let todo = true;
      for (let dy = -1; dy <= 1 && todo; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !esArbol(x + dx, y + dy)) { todo = false; break; }
      if (todo) interiores.add(i);
    }
    // El caz del molino se pinta con agua, con sus orillas y su talud como el resto; mientras va seco, su lecho
    // va encima. Sin la piedra cantora no cambia, así que el lecho se queda pintado en el suelo.
    const cauce = av.cauce?.length ? av.cauce : null, antes = cauce?.map(c => av.suelo[av.i(c.x, c.y)]);
    if (cauce) for (const c of cauce) av.suelo[av.i(c.x, c.y)] = SUELO.agua;
    pintarSuelo(g, av, S, rnd, { mazmorra, interiores });
    if (cauce) cauce.forEach((c, k) => { av.suelo[av.i(c.x, c.y)] = antes[k]; });
    let seco = cauce && cauce.some(c => c.lleno < 1) ? pintarLechoSeco(av, S) : null;
    if (seco && !av.molino) { g.drawImage(seco.lienzo, seco.x * S, seco.y * S); seco = null; }
    // La acequia crecida, mientras no baje: aparte, cómo queda esa orilla sin el agua (para destaparla al bajar).
    let crecida = null;
    const C = av.crecida;
    if (C && C.estado !== 'baja') {
      let x0 = W, y0 = av.alto, x1 = 0, y1 = 0;
      for (const c of C.casillas) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); }
      x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W, x1 + 2); y1 = Math.min(av.alto, y1 + 2);
      const lc = lienzo((x1 - x0) * S, (y1 - y0) * S), gc = lc.getContext('2d');
      gc.translate(-x0 * S, -y0 * S);
      const cambia = [...C.casillas.map(c => [c.x, c.y, SUELO[C.def.suelo ?? 'arena']]), ...(cauce ?? []).map(c => [c.x, c.y, SUELO.agua])];
      const antes = cambia.map(([x, y]) => av.suelo[av.i(x, y)]);
      for (const [x, y, v] of cambia) av.suelo[av.i(x, y)] = v;
      pintarSuelo(gc, av, S, azar(semilla), { mazmorra, interiores });
      cambia.forEach(([x, y], k) => { av.suelo[av.i(x, y)] = antes[k]; });
      crecida = { lienzo: lc, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    // Agua (para el brillo animado) y árboles sueltos (se dibujan con los personajes).
    const agua = [];
    for (let y = 0; y < av.alto; y++) for (let x = 0; x < av.ancho; x++) if (av.sueloEn(x, y) === SUELO.agua) agua.push([x, y]);
    const enAgua = new Set(agua.map(([x, y]) => y * av.ancho + x));
    // Los árboles junto a sitios por donde se anda son más pequeños (para no tapar el camino).
    const andable = (x, y) => av.dentro(x, y) && av.sueloEn(x, y) !== SUELO.agua && av.sueloEn(x, y) !== SUELO.muro && !enArbol.has(y * W + x);
    const arboles = av.cosas.filter(c => c.tipo === 'arbol' && !interiores.has(c.ty * W + c.tx)).map(c => {
      const borde = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => andable(c.tx + dx, c.ty + dy));
      return { ...c, v: Math.floor(rnd() * 3), escala: (borde ? .74 : .9) + rnd() * .12, dx: borde ? 0 : (rnd() - .5) * .25, flip: rnd() < .5 };
    });
    // Antorchas en los muros que dan a una sala.
    const antorchas = [];
    if (mazmorra) {
      for (let y = 0; y < av.alto - 1; y++) for (let x = 1; x < av.ancho - 1; x++) {
        if (av.sueloEn(x, y) === SUELO.muro && av.sueloEn(x, y + 1) === SUELO.piedra && (x * 7 + y * 3) % 6 === 0) antorchas.push({ x: x + .5, y: y + .62, fase: rnd() * 9 });
      }
    }
    const deco = decorar(av, azar(id.length * 131 + 7), mazmorra);
    this.nivel = { id, S, suelo, agua, enAgua, seco, crecida, arboles, antorchas, deco, mazmorra, sucio: false, av };
    this.patronAgua = null;
  }

  // ───────────────────────── fotograma ─────────────────────────
  /** cam: { x, y } centro de la vista en casillas; fx: efectos (partículas, temblor, destellos). */
  dibujar(av, cam, t, fx) {
    if (!this.nivel || this.nivel.id !== av.nivelId || this.nivel.sucio || this.nivel.av !== av) this.prepararNivel(av);
    const g = this.g, T = this.tile, dpr = this.dpr, N = this.nivel;
    const vw = this.vistaW, vh = this.vistaH;
    let ox = cam.x - vw / 2, oy = cam.y - vh / 2;
    if (fx?.temblor) { ox += fx.temblor.x / T; oy += fx.temblor.y / T; }
    this.ox = ox; this.oy = oy;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = N.mazmorra ? '#0b0a08' : '#0a1a11';
    g.fillRect(0, 0, this.ancho, this.alto);
    // Suelo.
    const sx = ox * N.S, sy = oy * N.S;
    g.imageSmoothingEnabled = true;
    g.drawImage(N.suelo, sx, sy, vw * N.S, vh * N.S, 0, 0, this.ancho, this.alto);
    this.aguaViva(av, t, ox, oy);
    if (av.cauce?.length) this.caz(av, t);
    if (av.crecida) this.crecida(av, t);
    // Lo que va pegado al suelo (losas, puentes, nenúfares, sombras de los que vuelan).
    const x0 = Math.floor(ox) - 2, x1 = Math.ceil(ox + vw) + 2, y0 = Math.floor(oy) - 2, y1 = Math.ceil(oy + vh) + 4;
    const vis = c => c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1;
    for (const d of N.deco.planas) if (vis(d)) this.loto(d, t);
    for (const c of av.cosas) if (vis(c) && PLANAS.has(c.tipo)) this.cosaPlana(c, av, t);
    if (av.babas?.length) this.babas(av.babas.filter(vis));
    // Marcas de ataque (dónde caerá el picado).
    for (const e of av.enemigos) if (e.blanco && ['apunta', 'picado', 'agacha', 'salto'].includes(e.estado)) this.marca(e, t);
    // Ayuda: dónde caería Lunar si saltara ahora (solo si el salto cruza agua o cae sobre la Avispa).
    if (this.ayudas) { const p = av.previsionSalto?.(); if (p) this.prevision(av.ranas.lunar, p, t); }
    // Personajes y cosas altas, de atrás adelante.
    const lista = [];
    for (const c of av.cosas) if (vis(c) && !PLANAS.has(c.tipo) && c.tipo !== 'arbol') lista.push({ y: c.ty + (c.h ?? 1) - .02 + (c.tipo === 'edificio' ? 0 : 0), c });
    for (const a of N.arboles) if (vis(a)) lista.push({ y: a.y + .3, arbol: a });
    for (const o of av.objetos) if (vis(o)) lista.push({ y: o.y, objeto: o });
    for (const e of av.enemigos) if (vis(e)) lista.push({ y: e.y + (e.vuela && !['picado', 'clavada', 'mareada', 'sacude'].includes(e.estado) ? .4 : 0), e });
    for (const r of Object.values(av.ranas)) lista.push({ y: r.y, r });
    for (const a of N.antorchas) if (vis(a)) lista.push({ y: a.y - .6, antorcha: a });
    for (const d of N.deco.altas) if (vis(d)) lista.push({ y: d.y, deco: d });
    const ar = this.arrepentida;
    if (ar && ar.nivel === av.nivelId && this.spr['avispa-arrepentida']) lista.push({ y: ar.y, arrepentida: ar });
    lista.sort((a, b) => a.y - b.y);
    for (const d of lista) {
      if (d.r) this.rana(d.r, av, t);
      else if (d.e) this.enemigo(d.e, t);
      else if (d.c) this.cosaAlta(d.c, av, t);
      else if (d.arbol) this.arbol(d.arbol, t);
      else if (d.objeto) this.objeto(d.objeto, t);
      else if (d.antorcha) this.antorcha(d.antorcha, t);
      else if (d.deco) this.decorado(d.deco, t);
      else if (d.arrepentida) this.avispaArrepentida(d.arrepentida, t);
    }
    for (const p of av.proyectiles) this.proyectil(p, t);
    if (fx) fx.dibujar(g, this, t);
    this.luz(av, t, fx);
    if (this.iris) this.pintarIris(this.iris);
  }

  /** Cambio de zona: todo negro salvo un círculo alrededor de la rana, que se cierra o se abre. */
  pintarIris({ abierto, rana }) {
    const g = this.g, T = this.tile, X = this.px(rana.x), Y = this.py(rana.y) - .7 * T;
    const R = Math.hypot(Math.max(X, this.ancho - X), Math.max(Y, this.alto - Y)) * abierto;
    g.fillStyle = '#000';
    g.beginPath(); g.rect(0, 0, this.ancho, this.alto);
    if (R > .5) g.arc(X, Y, R, 0, TAU, true);
    g.fill('evenodd');
    if (R > 1 && abierto < .98) { g.strokeStyle = `rgba(255,214,140,${.45 * (1 - abierto)})`; g.lineWidth = 3; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.stroke(); }
  }

  /** Casilla (x, y) → píxeles CSS en pantalla. */
  px(x) { return (x - this.ox) * this.tile; }
  py(y) { return (y - this.oy) * this.tile; }

  aguaViva(av, t, ox, oy) {
    const N = this.nivel, g = this.g, T = this.tile;
    if (!N.agua.length) return;
    if (!this.patronAgua) this.patronAgua = pintarOndas(Math.round(T * 2));
    g.save();
    g.beginPath();
    const x0 = Math.floor(ox) - 1, x1 = Math.ceil(ox + this.vistaW) + 1, y0 = Math.floor(oy) - 1, y1 = Math.ceil(oy + this.vistaH) + 1;
    let alguna = false;
    for (const [x, y] of N.agua) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      g.rect(Math.floor(this.px(x)), Math.floor(this.py(y)), Math.ceil(T) + 1, Math.ceil(T) + 1);
      alguna = true;
    }
    if (!alguna) { g.restore(); return; }
    g.clip();
    const pat = g.createPattern(this.patronAgua, 'repeat');
    const L = this.patronAgua.width;
    for (const [vx, vy, a] of [[.18, .07, .55], [-.11, .13, .38]]) {
      const dx = ((-ox * T + t * vx * T * 3) % L + L) % L - L, dy = ((-oy * T + t * vy * T * 3) % L + L) % L - L;
      g.globalAlpha = a;
      g.translate(dx, dy);
      g.fillStyle = pat;
      g.fillRect(0, 0, this.ancho + L * 2, this.alto + L * 2);
      g.translate(-dx, -dy);
    }
    g.restore();
    g.globalAlpha = 1;
  }

  // ───────────────────────── el caz del molino ─────────────────────────
  /**
   * El lecho seco tapa lo que el agua aún no ha alcanzado; delante del agua, espuma y barro que se oscurece.
   * Después, el agua que corre, las ondas de una rana que el agua pilla dentro y las de la rueda cuando canta.
   */
  caz(av, t) {
    const N = this.nivel, g = this.g, T = this.tile, m = av.molino, W = av.ancho;
    const es = (x, y) => av.dentro(x, y) && av.esCauce[y * W + x] === 1;
    // El agua nueva brilla y se mueve como la de siempre.
    for (const c of av.cauce) {
      const k = c.y * W + c.x;
      if (c.lleno > 0 && !N.enAgua.has(k)) { N.enAgua.add(k); N.agua.push([c.x, c.y]); }
    }
    if (N.seco) {
      const L = N.seco;
      let alguno = false;
      g.save(); g.beginPath();
      for (const c of av.cauce) {
        if (c.lleno >= 1) continue;
        alguno = true;
        // La casilla (y, de lado, hasta las esquinas redondeadas de la orilla), menos lo que ya lleva agua.
        const f = c.lleno, a = (ex, ey) => (es(c.x + ex, c.y + ey) ? 0 : .5);
        let x = c.x, y = c.y, w = 1, h = 1;
        if (c.dx) { y -= a(0, -1); h += a(0, -1) + a(0, 1); } else { x -= a(-1, 0); w += a(-1, 0) + a(1, 0); }
        if (c.dy > 0) { y += f; h -= f; } else if (c.dy < 0) h -= f; else if (c.dx > 0) { x += f; w -= f; } else w -= f;
        g.rect(this.px(x), this.py(y), w * T, h * T);
      }
      if (alguno) { g.clip(); g.drawImage(L.lienzo, this.px(L.x), this.py(L.y), L.w * T, L.h * T); }
      g.restore();
      if (!alguno) N.seco = null;
    }
    if (!m) return;
    g.lineCap = 'round';
    // El frente del agua.
    for (const c of av.cauce) {
      if (c.lleno <= 0 || c.lleno >= 1) continue;
      const f = c.lleno, ux = c.dx, uy = c.dy, vx = -uy, vy = ux;
      const fx = c.x + .5 - ux * .5 + ux * f, fy = c.y + .5 - uy * .5 + uy * f;
      const X = this.px(fx), Y = this.py(fy), delante = Math.min(.35, 1 - f) * T;
      if (delante > 1) {
        const gr = g.createLinearGradient(X, Y, X + ux * delante, Y + uy * delante);
        gr.addColorStop(0, 'rgba(20,13,7,.55)'); gr.addColorStop(1, 'rgba(20,13,7,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(X - vx * T * .46, Y - vy * T * .46); g.lineTo(X + vx * T * .46, Y + vy * T * .46);
        g.lineTo(X + vx * T * .46 + ux * delante, Y + vy * T * .46 + uy * delante); g.lineTo(X - vx * T * .46 + ux * delante, Y - vy * T * .46 + uy * delante);
        g.fill();
      }
      const onda = n => Math.sin(t * 9 + n * 2.3 + c.d) * T * .05;
      const p0 = [X - vx * T * .44, Y - vy * T * .44], p1 = [X + vx * T * .44, Y + vy * T * .44];
      const traza = () => {
        g.beginPath(); g.moveTo(p0[0], p0[1]);
        g.quadraticCurveTo(X - vx * T * .2 + ux * onda(1), Y - vy * T * .2 + uy * onda(1), X + ux * onda(2), Y + uy * onda(2));
        g.quadraticCurveTo(X + vx * T * .2 + ux * onda(3), Y + vy * T * .2 + uy * onda(3), p1[0], p1[1]);
        g.stroke();
      };
      g.strokeStyle = 'rgba(225,246,255,.3)'; g.lineWidth = T * .14; traza();
      g.strokeStyle = 'rgba(248,253,255,.85)'; g.lineWidth = Math.max(1.5, T * .05); traza();
      g.fillStyle = 'rgba(245,252,255,.8)';
      for (let i = 0; i < 3; i++) {
        const q = (i - 1) * .3 + Math.sin(t * 3 + i * 2) * .04, b = Math.abs(Math.sin(t * 5 + i * 1.7)) * T * .05;
        g.beginPath(); g.arc(X + vx * T * q - ux * b, Y + vy * T * q - uy * b, T * (.025 + i * .008), 0, TAU); g.fill();
      }
    }
    // El agua que corre por el caz.
    for (const c of av.cauce) {
      if (c.lleno <= 0) continue;
      const ux = c.dx, uy = c.dy, vx = -uy, vy = ux;
      for (let i = 0; i < 2; i++) {
        const q = (t * 1.3 + i * .5 + c.d * .37) % 1;
        if (q > c.lleno - .1) continue;
        const o = (i ? .18 : -.2) + Math.sin(c.d * 3.1 + i) * .08;
        const bx = c.x + .5 - ux * .5 + ux * q + vx * o, by = c.y + .5 - uy * .5 + uy * q + vy * o;
        g.strokeStyle = `rgba(205,240,250,${.3 * Math.sin(q * Math.PI)})`; g.lineWidth = Math.max(1, T * .035);
        g.beginPath(); g.moveTo(this.px(bx), this.py(by)); g.lineTo(this.px(bx + ux * .2), this.py(by + uy * .2)); g.stroke();
      }
    }
    // Una rana que se queda dentro: el agua la rodea (y no se vuelve honda hasta que sale).
    for (const r of Object.values(av.ranas)) {
      const x = Math.floor(r.x), y = Math.floor(r.y);
      if (r.salto || !es(x, y) || av.plataforma?.[y * W + x] >= 2) continue;
      const c = av.cauce.find(k => k.x === x && k.y === y);
      if (!c || c.lleno < .5) continue;
      for (let i = 0; i < 2; i++) {
        const q = (t * .9 + i * .5) % 1;
        g.strokeStyle = `rgba(225,248,255,${.55 * (1 - q)})`; g.lineWidth = Math.max(1, T * .03);
        g.beginPath(); g.ellipse(this.px(r.x), this.py(r.y + .04), T * (.24 + q * .34), T * (.1 + q * .14), 0, 0, TAU); g.stroke();
      }
    }
    // La rueda canta: con cada nota, ondas en el agua donde entra.
    const k = av.tiempo - m.notaEn;
    if (k >= 0 && k < 1.5) {
      const [bx, by] = this.baseRueda ?? [av.nivel.cauce.rueda[0], av.nivel.cauce.rueda[1] + .82];
      for (let i = 0; i < 2; i++) {
        const q = (k - i * .25) / 1.2;
        if (q < 0 || q > 1) continue;
        g.strokeStyle = `rgba(230,248,255,${.65 * (1 - q) * (m.fuerza ?? .55)})`; g.lineWidth = Math.max(1, T * .035);
        g.beginPath(); g.ellipse(this.px(bx), this.py(by), T * (.45 + q * 1.15), T * (.12 + q * .3), 0, 0, TAU); g.stroke();
      }
    }
  }

  // ───────────────────────── la acequia crecida ─────────────────────────
  /**
   * Con el agua alta, solo se mueve una cosa allí: un hilo de agua que se cuela entre los juncos de la salida.
   * Al cortarlos, el agua se escapa por el hueco y la orilla asoma desde lo más lejos hacia la acequia: encima, la
   * orilla seca pintada aparte; en el borde del agua, espuma; detrás, arena mojada que se va secando.
   */
  crecida(av, t) {
    const C = av.crecida, N = this.nivel, g = this.g, T = this.tile, W = av.ancho;
    const es = (x, y) => av.dentro(x, y) && av.esCrecida[y * W + x] === 1;
    const presa = av.cosas.find(c => c.presa);
    if (presa && !N.salida) {
      // Hacia dónde se va el agua por la presa: del lado contrario a la crecida.
      let cx = 0, cy = 0;
      for (const c of C.casillas) { cx += c.x + .5; cy += c.y + .5; }
      cx /= C.casillas.length; cy /= C.casillas.length;
      let mejor = null, lejos = -1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = presa.tx + dx, y = presa.ty + dy;
        if (av.sueloEn(x, y) !== SUELO.agua || es(x, y)) continue;
        const d = Math.hypot(x + .5 - cx, y + .5 - cy);
        if (d > lejos) { lejos = d; mejor = [dx, dy]; }
      }
      N.salida = mejor ?? [1, 0];
    }
    // Si se vuelve a cargar el nivel (al caer) con la acequia otra vez alta, su agua vuelve a brillar.
    if (N.crecidaDe !== C.casillas) {
      N.crecidaDe = C.casillas;
      for (const c of C.casillas) { const k = c.y * W + c.x; if (c.seco < .55 && !N.enAgua.has(k)) { N.enAgua.add(k); N.agua.push([c.x, c.y]); } }
    }
    if (C.estado === 'alta') { if (presa?.vivo) this.hilo(presa, N.salida, t, .5); return; }
    // Lo que ya no tiene agua deja de brillar como agua.
    let quita = false;
    for (const c of C.casillas) if (!c.fuera && c.seco >= .55) { c.fuera = true; quita = true; N.enAgua.delete(c.y * W + c.x); }
    if (quita) N.agua = N.agua.filter(([x, y]) => N.enAgua.has(y * W + x));
    // Cada casilla, en su sentido: desde atrás (lo más lejos de la acequia) hasta `a`; a los lados, hasta los vecinos.
    const caja = (c, a0, a1, b0, b1) => {
      const ux = c.dx, uy = c.dy;
      if (uy) {
        const [ya, yb] = uy < 0 ? [c.y + 1 - a1, c.y + 1 - a0] : [c.y + a0, c.y + a1];
        const [xa, xb] = uy < 0 ? [c.x + b0, c.x + b1] : [c.x + 1 - b1, c.x + 1 - b0];
        return [xa, ya, xb - xa, yb - ya];
      }
      const [xa, xb] = ux > 0 ? [c.x + a0, c.x + a1] : [c.x + 1 - a1, c.x + 1 - a0];
      const [ya, yb] = ux > 0 ? [c.y + b0, c.y + b1] : [c.y + 1 - b1, c.y + 1 - b0];
      return [xa, ya, xb - xa, yb - ya];
    };
    // Hasta dónde se destapa la orilla seca por fuera de la crecida: tapa la espuma de la orilla de antes.
    const mas = (x, y) => (es(x, y) ? 0 : av.sueloEn(x, y) === SUELO.agua ? .14 : .3);
    const L = N.crecida;
    if (L) {
      g.save(); g.beginPath();
      let alguna = false;
      for (const c of C.casillas) {
        const s = c.seco;
        if (s <= 0) continue;
        alguna = true;
        const lx = -c.dy, ly = c.dx;
        const [x, y, w, h] = caja(c, -mas(c.x - c.dx, c.y - c.dy), s >= 1 ? 1 + mas(c.x + c.dx, c.y + c.dy) : s, -mas(c.x - lx, c.y - ly), 1 + mas(c.x + lx, c.y + ly));
        g.rect(this.px(x), this.py(y), w * T, h * T);
      }
      if (alguna) { g.clip(); g.drawImage(L.lienzo, this.px(L.x), this.py(L.y), L.w * T, L.h * T); }
      g.restore();
    }
    // Arena mojada: oscura donde el agua acaba de irse; se seca en unos segundos.
    for (const c of C.casillas) {
      const s = c.seco;
      if (s <= 0) continue;
      const k = s < 1 ? 1 : clamp(1 - (av.tiempo - (c.secoEn ?? -99)) / 7, 0, 1);
      if (k <= 0) continue;
      const [x, y, w, h] = caja(c, 0, Math.min(s, 1), 0, 1);
      g.fillStyle = `rgba(22,15,8,${.34 * k})`;
      g.fillRect(this.px(x), this.py(y), w * T, h * T);
    }
    // El borde del agua que se retira: espuma que tiembla.
    g.lineCap = 'round';
    for (const c of C.casillas) {
      const s = c.seco;
      if (s <= 0 || s >= 1) continue;
      // La línea del borde (a lo ancho de la casilla), ondulando hacia delante y hacia atrás.
      const [x, y, w, h] = caja(c, s, s, 0, 1), ux = c.dx, uy = c.dy;
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const q = i / 4, o = Math.sin(t * 8 + (x + w * q + y + h * q) * 3.1) * .04; // por posición: sin saltos entre casillas
        const px = this.px(x + w * q + ux * o), py = this.py(y + h * q + uy * o);
        if (i) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.strokeStyle = 'rgba(225,246,255,.3)'; g.lineWidth = T * .12; g.stroke();
      g.strokeStyle = 'rgba(248,253,255,.8)'; g.lineWidth = Math.max(1.5, T * .045); g.stroke();
    }
    // El agua corre hacia la salida mientras baja (y un poco después).
    const fuerza = C.estado === 'bajando' ? 1 : clamp(1 - (av.tiempo - (C.hasta ?? -99)) / 1.6, 0, 1);
    if (fuerza <= 0 || !presa) return;
    const [bx, by] = [presa.x, presa.y];
    for (const c of C.casillas) {
      if (c.seco >= .9) continue;
      const vx = bx - (c.x + .5), vy = by - (c.y + .5), d = Math.hypot(vx, vy) || 1, ux = vx / d, uy = vy / d;
      for (let i = 0; i < 2; i++) {
        const q = (t * 1.6 + i * .5 + c.x * .37 + c.y * .21) % 1;
        const sx = c.x + .5 + (i ? .2 : -.18) * -uy - ux * .4 + ux * q * .8, sy = c.y + .5 + (i ? .2 : -.18) * ux - uy * .4 + uy * q * .8;
        g.strokeStyle = `rgba(210,242,252,${.4 * fuerza * Math.sin(q * Math.PI) * (1 - c.seco)})`; g.lineWidth = Math.max(1, T * .035);
        g.beginPath(); g.moveTo(this.px(sx), this.py(sy)); g.lineTo(this.px(sx + ux * .22), this.py(sy + uy * .22)); g.stroke();
      }
    }
    this.hilo(presa, N.salida, t, 1.6 * fuerza);
  }

  /** Lo que tapa la salida de la acequia, al pie de los juncos: ramas cruzadas, hojas y espuma del lado del agua alta. */
  atasco(c, X, Y, t) {
    const g = this.g, T = this.tile, [sx, sy] = this.nivel?.salida ?? [1, 0];
    g.save();
    g.lineCap = 'round';
    const ramas = [[-.46, .2, .44, .34, '#3b2a18'], [-.38, .38, .4, .22, '#4e3820'], [-.3, .1, .3, .42, '#2e2114'], [-.44, .44, .1, .3, '#5a4226']];
    for (const [x0, y0, x1, y1, col] of ramas) {
      g.strokeStyle = 'rgba(8,12,10,.45)'; g.lineWidth = T * .075;
      g.beginPath(); g.moveTo(X + x0 * T + 1, Y + y0 * T + 2); g.lineTo(X + x1 * T + 1, Y + y1 * T + 2); g.stroke();
      g.strokeStyle = col; g.lineWidth = T * .055;
      g.beginPath(); g.moveTo(X + x0 * T, Y + y0 * T); g.lineTo(X + x1 * T, Y + y1 * T); g.stroke();
    }
    g.fillStyle = 'rgba(95,120,52,.85)';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(X + (-.36 + i * .17) * T, Y + (.26 + (i % 2) * .12) * T, T * .07, T * .035, i * .9, 0, TAU); g.fill(); }
    // Espuma que se arremolina contra la mata, del lado de la crecida.
    for (let i = 0; i < 4; i++) {
      const q = (t * .7 + i * .25) % 1, a = .5 * Math.sin(q * Math.PI);
      g.strokeStyle = `rgba(235,250,255,${a})`; g.lineWidth = Math.max(1, T * .03);
      const cx = X - sx * T * (.48 + q * .18) + (i - 1.5) * T * .16 * -sy, cy = Y + T * .3 - sy * T * (.48 + q * .18) + (i - 1.5) * T * .16 * sx;
      g.beginPath(); g.ellipse(cx, cy, T * (.06 + q * .05), T * (.025 + q * .02), 0, 0, TAU); g.stroke();
    }
    g.restore();
  }

  /** Agua que pasa por la salida de la presa: rayas que se van y burbujas (más, cuanto más `fuerza`). */
  hilo(presa, [sx, sy], t, fuerza) {
    const g = this.g, T = this.tile, lx = -sy, ly = sx;
    const n = Math.round(2 + fuerza * 3);
    for (let i = 0; i < n; i++) {
      const q = (t * (.9 + fuerza * .5) + i / n + Math.sin(i * 3.7) * .2) % 1;
      const o = (i / Math.max(1, n - 1) - .5) * (.2 + fuerza * .25);
      const x = presa.x + sx * (.25 + q * (.7 + fuerza * .4)) + lx * o, y = presa.y + sy * (.25 + q * (.7 + fuerza * .4)) + ly * o;
      g.strokeStyle = `rgba(220,246,255,${Math.min(.85, .3 + fuerza * .25) * Math.sin(q * Math.PI)})`; g.lineWidth = Math.max(1, T * (.03 + fuerza * .01));
      g.beginPath(); g.moveTo(this.px(x), this.py(y)); g.lineTo(this.px(x + sx * (.14 + fuerza * .06)), this.py(y + sy * (.14 + fuerza * .06))); g.stroke();
    }
    if (fuerza > .8) {
      g.fillStyle = 'rgba(245,252,255,.75)';
      for (let i = 0; i < 4; i++) {
        const q = (t * 2.2 + i * .27) % 1, b = Math.abs(Math.sin(t * 6 + i * 1.9)) * T * .05;
        g.beginPath(); g.arc(this.px(presa.x + sx * (.3 + q * .4) + lx * (i - 1.5) * .12), this.py(presa.y + sy * (.3 + q * .4) + ly * (i - 1.5) * .12) - b, T * (.022 + (i % 2) * .01), 0, TAU); g.fill();
      }
    }
  }

  sombra(x, y, rx, ry = rx * .42, a = .28) {
    const g = this.g, T = this.tile;
    g.fillStyle = `rgba(10,20,12,${a})`;
    g.beginPath(); g.ellipse(this.px(x), this.py(y), rx * T, ry * T, 0, 0, TAU); g.fill();
  }

  /** Dibuja un sprite con los pies en (x, y) casillas. ancla / anclaX: dónde están los pies dentro del dibujo
   *  (fracción del alto y del ancho). Voltear y girar se hacen alrededor de ese punto. */
  sprite(c, x, y, { flip = false, ancla = .95, anclaX = .5, escalaX = 1, escalaY = 1, giro = 0, alfa = 1, alto = 0 } = {}) {
    const g = this.g, dpr = this.dpr;
    const w = c.width / dpr, h = c.height / dpr;
    g.save();
    g.translate(this.px(x), this.py(y) - alto * this.tile);
    if (giro) g.rotate(giro);
    g.scale(flip ? -escalaX : escalaX, escalaY);
    if (alfa !== 1) g.globalAlpha = alfa;
    g.drawImage(c, -w * anclaX, -h * ancla, w, h);
    g.restore();
  }

  /** Dibuja uno de los dibujos de Aventura Pro con su ancla; devuelve false si no cargó. */
  pintado(k, x, y, op = {}) {
    const c = this.spr[k];
    if (!c) return false;
    const [, , ax, ay] = PINTADOS[k.split(':')[0]];
    this.sprite(c, x, y, { anclaX: ax, ancla: ay, ...op });
    return true;
  }

  rana(r, av, t) {
    const id = r.id, spr = this.spr, activa = av.activa === id;
    // k: pose de andar y demás (ancla en los pies, .955); pin: dibujo pintado, con su propia ancla.
    let k = id + '-a', flip = r.flip, ancla = .955, sx = 1, sy = 1, alto = 0, giro = 0, pin = null;
    const v = Math.hypot(r.vx, r.vy);
    const izquierda = r.dir[0] < -.15 ? true : r.dir[0] > .15 ? false : r.flip;
    // Al andar, cuatro dibujos: a, paso, b, paso (si falta el paso intermedio, a y b como antes).
    const u = r.andado / CICLO, paso = ['a', 'paso', 'b', 'paso'][Math.floor(u * 4) % 4];
    if (r.trofeo) { k = id + '-trofeo'; flip = false; }
    else if (r.estado === 'herida') { k = id + '-herida'; }
    else if (r.salto) {
      const s = r.salto, f = Math.min(1, s.t / s.dur);
      alto = Math.sin(f * Math.PI) * s.alto;
      if (id === 'lunar') k = f < .22 ? 'lunar-impulso' : f < .78 ? 'lunar-vuelo' : 'lunar-aterriza';
      else k = 'solar-agacha';
      flip = (s.x1 - s.x0) < -.05 ? true : (s.x1 - s.x0) > .05 ? false : r.flip;
      if (Math.abs(s.x1 - s.x0) < .3) k = f < .5 ? id + '-agacha' : id + (r.cara === 'espalda' ? '-espalda-a' : '-frente-a');
    } else if (r.remolino) {
      // Remolino: la rana pasa por sus cuatro caras mientras gira, con la espada extendida:
      // de lado, el remolino pintado (volteado al pasar por la izquierda); de frente y de espaldas, el tajo.
      const cara = this.caraRemolino(r);
      if (cara === 'lado-d' || cara === 'lado-i') {
        flip = cara === 'lado-i';
        if (spr[id + '-remolino']) pin = id + '-remolino'; else k = id + '-golpe';
      } else if (spr[id + '-tajo-' + cara]) { pin = id + '-tajo-' + cara; flip = cara === 'frente'; }
      else { k = id + '-golpe'; flip = cara === 'espalda' && r.flip; }
    } else if (r.voltereta) {
      // Voltereta: hecha una bola, da una vuelta entera hacia donde rueda.
      const f = Math.min(1, r.voltereta.t / VOLTERETA.dur);
      flip = r.voltereta.dx < -.2 ? true : r.voltereta.dx > .2 ? false : r.flip;
      giro = (flip ? -1 : 1) * f * TAU;
      // La bola pintada gira alrededor de su centro, que va a la altura del radio (rueda sobre el suelo).
      if (spr[id + '-voltereta']) { pin = id + '-voltereta'; alto = BOLA.radio + Math.sin(f * Math.PI) * .1; }
      else { k = id + '-agacha'; ancla = .64; sx = sy = .8; alto = .44 + Math.sin(f * Math.PI) * .1; }
    } else if (r.carga > .12 && !r.espada) {
      // Cargando: la espada atrás, quieta y temblando cuando ya está lista.
      if (spr[id + '-carga-' + r.cara]) { pin = id + '-carga-' + r.cara; flip = r.cara === 'lado' && izquierda; }
      else if (r.cara !== 'lado' && spr[id + '-tajo-' + r.cara]) { pin = id + '-tajo-' + r.cara; flip = false; }
      else k = id + '-golpe';
    } else if (r.espada) {
      // Tajo en tres tiempos, al compás del golpe de verdad (véase faseTajo).
      const f = this.faseTajo(r);
      flip = f.flip;
      if (spr[id + '-' + f.pose + '-' + r.cara]) pin = id + '-' + f.pose + '-' + r.cara;
      else if (r.cara !== 'lado' && spr[id + '-tajo-' + r.cara]) pin = id + '-tajo-' + r.cara;
      else { k = id + '-golpe'; flip = izquierda; }
    }
    else if (r.escudo) { k = 'solar-escudo'; flip = izquierda; }
    else if (r.empuje && id === 'solar' && Math.abs(r.dir[0]) > Math.abs(r.dir[1])) { k = 'solar-empuja'; sx = 1 + Math.sin(t * 18) * .02; }
    else {
      const cara = r.cara === 'lado' ? '' : r.cara + '-';
      if (v > .4 && paso === 'paso' && spr[id + '-paso-' + r.cara]) pin = id + '-paso-' + r.cara;
      else k = id + '-' + cara + (v <= .4 ? 'a' : paso !== 'paso' ? paso : Math.floor(u * 2) % 2 ? 'b' : 'a');
    }
    const especial = r.espada || r.escudo || r.salto || r.estado === 'herida' || r.trofeo || r.empuje || r.remolino || r.voltereta || r.carga > .12;
    if (r.cara !== 'lado' && !especial) flip = false;
    // Respirar y botar al andar (lo más alto, en el paso intermedio).
    if (!r.salto && !r.voltereta && v < .4) { const b = Math.sin(t * 3 + (id === 'solar' ? 0 : 1.7)); sy = 1 + b * .018; sx = 1 - b * .012; }
    if (!r.salto && !r.voltereta && v > .4) alto = Math.abs(Math.sin(Math.PI * (2 * u - .25))) * .06;
    const lista = r.carga >= RANAS[id].remolino.carga;
    const tiembla = lista && !r.espada ? Math.sin(t * 70) * .012 : 0;
    // Sombra (más pequeña en el aire).
    const rs = (id === 'solar' ? .42 : .36) * (1 - (r.voltereta ? .1 : alto) * .35);
    this.sombra(r.x, r.y + .02, rs, rs * .4, .3 - alto * .1);
    if (r.salto && r.salto.alto > .5) { /* anillo de despegue lo pone fx */ }
    // Parpadeo al ser invulnerable.
    const parpadeo = r.inv > 0 && r.estado !== 'herida' && Math.floor(t * 18) % 2 === 0;
    const c = spr[k] ?? spr[id + '-a'];
    if (r.remolino) this.remolino(r, t, false);
    // Un pequeño impulso hacia donde corta, que llega a lo más en mitad del golpe; de espaldas, el arco va detrás de la rana.
    const em = r.espada ? this.impulso(r) : 0;
    const x = r.x + r.dir[0] * em + tiembla, y = r.y + r.dir[1] * em, alfa = activa || r.espera ? 1 : .97;
    if (r.espada && r.cara === 'espalda') this.tajo(r, t);
    if (!parpadeo) {
      if (pin) this.pintado(pin, x, y, { flip, escalaX: sx, escalaY: sy, alto, giro, alfa });
      else this.sprite(c, x, y, { flip, ancla, escalaX: sx, escalaY: sy, alto, giro, alfa });
    }
    if (!pin && r.estado === 'herida' && r.t < .12) this.sprite(spr[k + ':blanco'] ?? c, r.x, r.y, { flip, ancla, alto, alfa: .8 });
    if (r.espada && r.cara !== 'espalda') this.tajo(r, t);
    if (r.remolino) this.remolino(r, t, true);
    if (r.carga > .12 && !r.espada && !r.remolino) this.brilloCarga(r, t, lista, pin, flip);
    if (r.escudo) this.escudo(r, t);
    if (r.trofeo && av.trofeo) this.trofeo(r, av.trofeo, t);
    // Indicador de la rana que manejas / la que espera.
    if (activa && Object.values(av.ranas).some(o => o !== r && Math.hypot(o.x - r.x, o.y - r.y) > .2)) {
      const g = this.g, X = this.px(r.x), Y = this.py(r.y) - (ALTO_RANA[id] * .98 + alto) * this.tile;
      const b = Math.sin(t * 5) * 2;
      g.fillStyle = id === 'solar' ? '#ffcf4a' : '#9fe3ff';
      g.beginPath(); g.moveTo(X - 5, Y - 8 + b); g.lineTo(X + 5, Y - 8 + b); g.lineTo(X, Y - 1 + b); g.closePath(); g.fill();
    }
    if (r.espera) {
      const g = this.g, X = this.px(r.x) + this.tile * .32, Y = this.py(r.y) - ALTO_RANA[id] * .9 * this.tile;
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.font = `700 ${Math.round(this.tile * .32)}px system-ui, sans-serif`;
      g.fillText('…', X, Y + Math.sin(t * 3) * 2);
    }
  }

  /**
   * El tajo en tres tiempos, al compás del golpe de verdad (RANAS[id].espada en nucleo.mjs):
   * antes de `desde` la espada aún no puede dar (prepara); entre `desde` y `hasta` da (tajo); después, remata.
   * Los dibujos van en un sentido (de lado, de arriba abajo; de frente, volteado, de derecha a izquierda;
   * de espaldas, de izquierda a derecha). Un golpe sí y otro no del combo el arco va al revés, y entonces
   * los dibujos también: así cada tajo empieza donde acabó el anterior.
   */
  faseTajo(r) {
    const def = RANAS[r.id].espada, t = r.espada.t, l = r.espada.lado ? 1 : -1;
    const ida = r.cara === 'lado' ? Math.cos(Math.atan2(r.dir[1], r.dir[0])) * l > 0 : l > 0;
    const momento = t < def.desde ? 0 : t <= def.hasta ? 1 : 2;
    const pose = ['prepara', 'tajo', 'remata'][ida ? momento : 2 - momento];
    const flip = r.cara === 'lado' ? (r.dir[0] < -.15 ? true : r.dir[0] > .15 ? false : r.flip) : r.cara === 'frente';
    return { pose, flip, momento };
  }

  /** Cuánto se adelanta la rana al cortar: nada al empezar, lo más en mitad del golpe, nada al acabar. */
  impulso(r) {
    const def = RANAS[r.id].espada, t = r.espada.t, m = (def.desde + def.hasta) / 2;
    return Math.sin(Math.PI / 2 * (t < m ? t / m : Math.max(0, 1 - (t - m) / (def.dur - m)))) * .07;
  }

  /** El arco del tajo: sale cuando la espada empieza a dar, barre hasta que deja de dar y luego se apaga. */
  tajo(r, t) {
    const def = RANAS[r.id].espada, te = r.espada.t;
    if (te < def.desde) return;
    const k = te <= def.hasta ? 1 : 1 - (te - def.hasta) / (def.dur - def.hasta);
    if (k <= 0) return;
    const g = this.g, T = this.tile;
    const a0 = Math.atan2(r.dir[1], r.dir[0]);
    const lado = r.espada.lado ? 1 : -1;
    const media = def.angulo / 2 + .25;
    const p = clamp((te - def.desde) / (def.hasta - def.desde), 0, 1);
    const ini = a0 - media * lado, fin = a0 - media * lado + 2 * media * lado * (1 - Math.pow(1 - p, 3));
    const X = this.px(r.x), Y = this.py(r.y) - .42 * T;
    const R = def.alcance * T;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const color = r.id === 'solar' ? [255, 210, 90] : [150, 230, 255];
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${(.55 - i * .16) * k * .8})`;
      g.lineWidth = T * (.28 - i * .07);
      g.lineCap = 'round';
      g.beginPath();
      const a = Math.min(ini, fin), b = Math.max(ini, fin);
      g.arc(X, Y, R * (.78 + i * .08), a, b);
      g.stroke();
    }
    g.restore();
  }

  /** Hacia dónde mira la rana en este momento del remolino (empieza mirando adonde apuntaba y da una vuelta). */
  caraRemolino(r) {
    const a = this.anguloRemolino(r);
    const cx = Math.cos(a), cy = Math.sin(a);
    if (Math.abs(cx) >= Math.abs(cy)) return cx > 0 ? 'lado-d' : 'lado-i';
    return cy > 0 ? 'frente' : 'espalda';
  }
  anguloRemolino(r) {
    // El mismo ángulo con el que el núcleo decide a quién da (barridoRemolino): la hoja dibujada y el golpe van juntos.
    return Math.atan2(r.dir[1], r.dir[0]) + barridoRemolino(r.id, r.remolino.t);
  }

  /** El remolino: un aro de luz que barre una vuelta entera. La mitad de atrás va detrás de la rana. */
  remolino(r, t, delante) {
    const d = RANAS[r.id].remolino, f = Math.min(1, r.remolino.t / d.dur);
    const g = this.g, T = this.tile, X = this.px(r.x), Y = this.py(r.y) - .42 * T;
    const R = d.radio * T * .82, fin = this.anguloRemolino(r), largo = Math.min(TAU * .9, (fin - Math.atan2(r.dir[1], r.dir[0])) + .3);
    const color = r.id === 'solar' ? [255, 210, 90] : [150, 230, 255];
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(X, Y); g.scale(1, REMOLINO.aplaste);
    // Solo los trozos del aro que caen delante (abajo) o detrás (arriba) de la rana.
    g.beginPath(); g.rect(-R * 1.4, delante ? 0 : -R * 1.4, R * 2.8, R * 1.4); g.clip();
    for (let i = 0; i < 4; i++) {
      const a = (.6 - i * .14) * (1 - f * .8);
      if (a <= 0) continue;
      g.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${a})`;
      g.lineWidth = T * (.34 - i * .07); g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, R * (.86 + i * .06), fin - largo * (1 - i * .18), fin); g.stroke();
    }
    g.restore();
  }

  /** La espada cargada: una luz que crece y, cuando está lista, un destello en cruz que gira. */
  brilloCarga(r, t, lista, pin, flip) {
    const g = this.g, T = this.tile, d = RANAS[r.id].remolino;
    const k = Math.min(1, r.carga / d.carga);
    let X = this.px(r.x + r.dir[0] * .5), Y = this.py(r.y + r.dir[1] * .25) - .55 * T;
    // Con el dibujo de cargar, la luz va en la hoja de la espada (que está atrás).
    if (HOJA_CARGA[pin] && this.spr[pin]) {
      const [, lado, ax, ay] = PINTADOS[pin], [hx, hy] = HOJA_CARGA[pin];
      X = this.px(r.x) + (hx - ax) * lado * T * (flip ? -1 : 1); Y = this.py(r.y) + (hy - ay) * lado * T;
    }
    const L = r.id === 'solar' ? this.spr.luzAmarilla : this.spr.luzCian, R = T * (.25 + k * .45) * (lista ? 1 + Math.sin(t * 14) * .12 : 1);
    g.save(); g.globalCompositeOperation = 'lighter';
    g.globalAlpha = .35 + k * .5;
    g.drawImage(L, X - R, Y - R, R * 2, R * 2);
    if (lista) {
      g.translate(X, Y); g.rotate(t * 3);
      g.fillStyle = r.id === 'solar' ? 'rgba(255,240,170,.9)' : 'rgba(210,245,255,.9)';
      for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(0, -T * .03); g.lineTo(T * .32, 0); g.lineTo(0, T * .03); g.closePath(); g.fill(); }
    }
    g.restore();
  }

  /** Lo que queda de un enemigo al morir: su silueta blanca que se hincha y se desvanece. */
  restos(p, k) {
    const d = ENEMIGO[p.clave], c = this.spr[p.clave + ':blanco'];
    if (!d || !c) return;
    const flip = (p.flip ? -1 : 1) !== d.mira, s = 1 + k * .45, [ax, ay] = this.anclaBicho(p.clave, d);
    this.sprite(c, p.x, p.y, { flip, anclaX: ax, ancla: ay, alto: p.z ?? 0, escalaX: s * (1 - k * .2), escalaY: s, alfa: (1 - k) * .9 });
  }

  /** Dónde apoya un bicho: el ancla de su dibujo pintado si cargó; si no, la del dibujado con código. */
  anclaBicho(pose, d) {
    const p = this.pintados?.[pose] && PINTADOS[pose];
    return p ? [p[2], p[3]] : [.5, d.ancla ?? .8];
  }

  escudo(r, t) {
    const g = this.g, T = this.tile;
    const a0 = Math.atan2(r.dir[1], r.dir[0]);
    const X = this.px(r.x) + r.dir[0] * T * .42, Y = this.py(r.y) - .45 * T + r.dir[1] * T * .3;
    g.save();
    g.translate(X, Y); g.rotate(a0);
    // Escudo de corteza: un óvalo de madera con vetas y un borde dorado.
    g.fillStyle = '#6d4526'; g.strokeStyle = '#e8b84a'; g.lineWidth = T * .06;
    g.beginPath(); g.ellipse(0, 0, T * .13, T * .36, 0, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(40,20,8,.6)'; g.lineWidth = T * .025;
    for (const d of [-.15, 0, .15]) { g.beginPath(); g.moveTo(-T * .05, d * T - T * .08); g.quadraticCurveTo(T * .04, d * T, -T * .04, d * T + T * .08); g.stroke(); }
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(255,220,120,${.25 + Math.sin(t * 10) * .1})`; g.lineWidth = T * .08;
    g.beginPath(); g.arc(-T * .1, 0, T * .55, -.9, .9); g.stroke();
    g.restore();
  }

  /**
   * La Avispa, vencida y arrepentida (la pone juego.mjs al acabar el combate): aparece con un soplo de polvo,
   * se queda flotando bajito mientras habla y, cuando termina (vete), se va volando hacia arriba.
   */
  avispaArrepentida(a, t) {
    const g = this.g, T = this.tile;
    a.desde ??= t;
    if (a.vete) a.seVa ??= t;
    const p = clamp((t - a.desde) / .45, 0, 1), v = a.seVa ? (t - a.seVa) / 2.2 : 0;
    if (v >= 1) { this.arrepentida = null; return; }
    const pop = p < 1 ? .82 + Math.sin(p * Math.PI * .8) * .26 : 1;
    const alto = .3 + Math.sin(t * 2.6) * .06 + v * v * 5;
    const x = a.x + v * v * 2.4 * (a.mira < 0 ? -1 : 1), alfa = p * (1 - clamp((v - .55) / .45, 0, 1));
    // Al irse mira hacia donde vuela; antes, hacia la rana (el dibujo mira a la izquierda).
    const flip = a.seVa ? a.mira > 0 : a.mira < 0;
    g.fillStyle = `rgba(10,8,4,${.28 * alfa / (1 + v * 4)})`;
    g.beginPath(); g.ellipse(this.px(a.x), this.py(a.y), T * .45, T * .14, 0, 0, TAU); g.fill();
    this.pintado('avispa-arrepentida', x, a.y, { flip, alto, alfa, escalaX: pop, escalaY: pop * (1 + Math.sin(t * 2.6) * .015) });
    if (p < 1) {
      g.strokeStyle = `rgba(255,240,200,${.6 * (1 - p)})`; g.lineWidth = Math.max(1.5, T * .05);
      g.beginPath(); g.ellipse(this.px(a.x), this.py(a.y) - T * .4, T * (.4 + p * 1.1), T * (.25 + p * .6), 0, 0, TAU); g.stroke();
    }
  }

  trofeo(r, tr, t) {
    const g = this.g, T = this.tile, X = this.px(r.x), Y = this.py(r.y) - (ALTO_RANA[r.id] + .2) * T;
    const k = Math.min(1, tr.t / .35);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(X, Y);
    g.rotate(t * .8);
    g.fillStyle = 'rgba(255,230,140,.35)';
    for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(T * .9 * k, -T * .1); g.lineTo(T * .9 * k, T * .1); g.closePath(); g.fill(); }
    g.restore();
    // La piedra sale del cofre callada y se enciende con un destello: vuelve a cantar.
    const piedra = tr.objeto === 'piedra-cantora' && PIEDRAS['piedra-callada'];
    const despierta = piedra ? clamp((tr.t - .45) / .25, 0, 1) : 1;
    const objeto = despierta < .5 ? 'piedra-callada' : tr.objeto;
    dibujarObjeto(g, objeto, X, Y + Math.sin(t * 4) * 2, T * (piedra ? .85 : .62) * k * (1 + Math.sin(despierta * Math.PI) * .15), t);
    if (piedra && tr.t >= .45 && tr.t < 1.1) {
      const f = clamp((tr.t - .45) / .65, 0, 1);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = `rgba(170,255,240,${.55 * (1 - f)})`;
      g.beginPath(); g.arc(X, Y, T * (.3 + f * 1.1), 0, TAU); g.fill();
      g.strokeStyle = `rgba(230,255,250,${.8 * (1 - f)})`; g.lineWidth = T * .06;
      g.beginPath(); g.arc(X, Y, T * (.4 + f * 1.6), 0, TAU); g.stroke();
      g.restore();
    }
  }

  enemigo(e, t) {
    const d = ENEMIGO[e.tipo], spr = this.spr, T = this.tile;
    if (e.tipo === 'pez') { this.pez(e, t, d); return; }
    let alto = 0, giro = 0, sx = 1, sy = 1, dx = 0;
    const flip = (e.flip ? -1 : 1) !== d.mira, morro = flip ? -1 : 1; // morro > 0: girar levanta la cabeza
    const enAire = e.vuela && !['picado', 'clavada', 'mareada', 'sacude', 'vencida'].includes(e.estado);
    if (enAire) alto = (e.tipo === 'jefe' ? 1.1 : .45) + Math.sin(e.fase * 6) * .08;
    if (e.tipo === 'jefe' && e.estado === 'entrada') alto = 1.1 + (1 - Math.min(1, e.t / 1.6)) * 4;
    if (e.estado === 'picado') { alto = (1 - Math.min(1, e.t / .3)) * (e.tipo === 'jefe' ? 1.1 : .45); giro = (e.flip ? -1 : 1) * .5; }
    if (e.estado === 'clavada' || e.estado === 'sacude') { giro = (e.flip ? -1 : 1) * (.55 + Math.sin(e.t * 30) * (e.estado === 'sacude' ? .2 : .05)); alto = .05; }
    if (e.estado === 'mareada') { giro = Math.sin(e.t * 6) * .3; alto = .1; }
    if (AVISOS.has(e.estado)) { dx = Math.sin(t * 60) * .03; if (e.tipo !== 'escarabajo') sy = 1 + Math.sin(t * 40) * .05; }
    if (e.tipo === 'escarabajo') {
      if (e.estado === 'carga') { sx = 1.06; sy = .95; }
      if (e.estado === 'aturdido') giro = Math.sin(e.t * 14) * .12;
      sy *= 1 + Math.sin(e.fase * 14) * .03;
    }
    if (e.tipo === 'saltamontes') {
      alto = e.z;
      if (e.estado === 'agacha') { sy *= .97 - Math.min(1, e.t / .62) * .07; sx = 1.04; }
      if (e.estado === 'descanso') sy *= 1 + Math.sin(e.t * 18) * .04 * Math.max(0, 1 - e.t);
    }
    if (e.tipo === 'caracol') {
      if (e.estado === 'ronda') sx = 1 + Math.sin(e.fase * 5) * .045; // se estira y encoge al reptar
      if (e.estado === 'aviso') { sx = .9; giro = morro * .08; }
      if (e.estado === 'cabezazo' && e.t < .25) { sx = 1.12; giro = -morro * .05; }
      if (e.estado === 'volteado') sy = 1 + Math.sin(e.t * 16) * .04;
      if (e.estado === 'concha' && e.t < .2) sy = .9 + e.t * .5;
    }
    if (e.tipo === 'jefe' && e.estado === 'vencida') { giro = e.t * 3; alto = Math.max(0, 1 - e.t * .5); }
    if (e.vuela && enAire) { sy *= 1 + Math.sin(t * 50 + e.id) * .025; }
    // La Avispa del Molino con sus poses pintadas: se encoge al apuntar, baja en picado y se queda clavada por el aguijón.
    let pose = null, ax = .5, ay = d.ancla ?? .8;
    if (e.tipo === 'saltamontes') {
      if (e.estado === 'agacha') pose = 'saltamontes-agacha';
      else if (e.vuelo) { pose = 'saltamontes-vuela'; giro = morro * (.35 - Math.min(1, e.vuelo.t / e.vuelo.dur) * .7); }
    } else if (e.tipo === 'caracol') {
      if (e.estado === 'concha') pose = 'caracol-concha';
      else if (e.estado === 'volteado') pose = 'caracol-volteado';
    }
    if (BICHOS[e.tipo]) [ax, ay] = this.anclaBicho(pose ?? e.tipo, d);
    if (e.tipo === 'jefe') {
      if (e.estado === 'apunta' && spr['jefe-prepara']) pose = 'jefe-prepara';
      else if (e.estado === 'picado' && spr['jefe-picado']) {
        pose = 'jefe-picado'; giro = 0;
        const k = Math.min(1, e.t / .3), [, , px, py] = PINTADOS[pose];
        ax = PICADO_DESDE[0] + (px - PICADO_DESDE[0]) * k; ay = PICADO_DESDE[1] + (py - PICADO_DESDE[1]) * k;
      } else if ((e.estado === 'clavada' || e.estado === 'sacude') && spr['jefe-clavada']) {
        pose = 'jefe-clavada'; alto = 0;
        giro = Math.sin(e.t * 30) * (e.estado === 'sacude' ? .16 : .025);
      }
      if (pose && pose !== 'jefe-picado') [, , ax, ay] = PINTADOS[pose];
    }
    const rs = d.alto * (e.tipo === 'escarabajo' || e.tipo === 'caracol' ? .5 : e.tipo === 'saltamontes' ? .4 : .32);
    this.sombra(e.x, e.y + .05, rs * (1 - alto * .15), rs * .4, .26);
    const base = pose ?? e.tipo, op = { flip, ancla: ay, anclaX: ax, escalaX: sx, escalaY: sy, giro, alto };
    let c = spr[base];
    if (e.destello > 0 && Math.floor(t * 30) % 2 === 0) c = spr[base + ':blanco'];
    if (e.tipo === 'jefe' && e.hp <= e.hpMax / 2 && e.estado !== 'vencida' && Math.floor(t * 4) % 2 === 0 && e.destello <= 0) {
      this.sprite(c, e.x + dx, e.y, op);
      this.sprite(spr[base + ':rojo'], e.x + dx, e.y, { ...op, alfa: .25 });
    } else this.sprite(c, e.x + dx, e.y, { ...op, alfa: e.tipo === 'jefe' && e.estado === 'vencida' ? Math.max(0, 1 - e.t / 2.6) : 1 });
    // Estrellitas de mareo.
    if (['aturdido', 'mareada', 'clavada', 'volteado'].includes(e.estado) || (e.tipo === 'saltamontes' && e.estado === 'descanso')) {
      const g = this.g, X = this.px(e.x), Y = this.py(e.y) - d.alto * .85 * T;
      g.fillStyle = '#ffe680';
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + i * TAU / 3;
        estrella(g, X + Math.cos(a) * T * .32, Y + Math.sin(a) * T * .1, T * .07);
      }
    }
    // Aviso: signo de exclamación.
    // Destello justo cuando empieza a avisar: «¡cuidado, que va!».
    if (AVISOS.has(e.estado) && e.t < .26) this.destelloAviso(this.px(e.x + dx) - morro * d.alto * (d.ancho ?? 1) * T * .2, this.py(e.y) - (d.alto * .62 + alto) * T, e.t / .26);
    if ((e.estado === 'aviso' || e.estado === 'agacha') && e.tipo !== 'jefe') {
      const g = this.g, X = this.px(e.x), Y = this.py(e.y) - (d.alto + alto + .15) * T;
      g.fillStyle = '#ff5a3c'; g.font = `900 ${Math.round(T * .45)}px system-ui, sans-serif`; g.textAlign = 'center';
      g.fillText('!', X, Y); g.textAlign = 'start';
    }
  }

  /** El pez escupidor: bajo el agua es una sombra que nada; al asomar sube entre burbujas. */
  pez(e, t, d) {
    const g = this.g, T = this.tile, X = this.px(e.x), Y = this.py(e.y);
    if (e.estado === 'bajo') {
      g.save(); g.translate(X, Y); g.rotate(Math.atan2(e.dir[1], e.dir[0]));
      g.fillStyle = 'rgba(8,24,30,.34)';
      g.beginPath(); g.ellipse(0, 0, T * .34, T * .13, 0, 0, TAU); g.fill();
      const cola = Math.sin(e.fase * 9) * T * .07;
      g.beginPath(); g.moveTo(-T * .28, 0); g.lineTo(-T * .5, -T * .11 + cola); g.lineTo(-T * .5, T * .11 + cola); g.closePath(); g.fill();
      g.restore();
      const k = (e.fase * .6) % 1;
      g.strokeStyle = `rgba(220,240,255,${(1 - k) * .22})`; g.lineWidth = T * .03;
      g.beginPath(); g.ellipse(X, Y, T * (.15 + k * .4), T * (.06 + k * .16), 0, 0, TAU); g.stroke();
      return;
    }
    let s = 1, pose = 'pez', dx = 0;
    if (e.estado === 'asoma') {
      const k = Math.min(1, e.t / .6);
      s = .15 + .85 * (1 - (1 - k) ** 3);
      if (e.t > .3) dx = Math.sin(t * 60) * .03;
      // Burbujas que suben.
      g.fillStyle = 'rgba(225,245,255,.7)';
      for (let i = 0; i < 5; i++) {
        const f = (e.t * 1.6 + i * .21) % 1;
        g.beginPath(); g.arc(X + Math.sin(i * 2.3 + e.t * 7) * T * .3, Y - f * T * .55, T * (.03 + (i % 3) * .015), 0, TAU); g.fill();
      }
    } else if (e.estado === 'escupe' && e.t < .3) pose = 'pez-escupe';
    else if (e.estado === 'hunde') s = Math.max(.05, 1 - e.t / .32);
    g.fillStyle = 'rgba(8,24,30,.3)';
    g.beginPath(); g.ellipse(X, Y + T * .04, T * .4, T * .14, 0, 0, TAU); g.fill();
    const flip = (e.flip ? -1 : 1) !== d.mira;
    let c = this.spr[pose];
    if (e.destello > 0 && Math.floor(t * 30) % 2 === 0) c = this.spr[pose + ':blanco'];
    const [ax, ay] = this.anclaBicho(pose, d);
    this.sprite(c, e.x + dx, e.y, { flip, anclaX: ax, ancla: ay, escalaX: .88 + .12 * s, escalaY: s });
    // El agua alrededor: un anillo que respira.
    g.strokeStyle = 'rgba(225,245,255,.55)'; g.lineWidth = T * .045;
    g.beginPath(); g.ellipse(X + dx * T, Y, T * (.44 + Math.sin(t * 5) * .02) * (.7 + .3 * s), T * .13, 0, 0, TAU); g.stroke();
    if (e.estado === 'asoma' && e.t < .26) this.destelloAviso(X, Y - T * .25, e.t / .26);
  }

  /** Rastro de babas del caracol: manchas húmedas que brillan y se secan. */
  babas(lista) {
    const g = this.g, T = this.tile;
    g.save();
    for (const b of lista) {
      const a = Math.min(1, b.vida / 1.5), X = this.px(b.x), Y = this.py(b.y);
      g.globalAlpha = .5 * a; g.fillStyle = '#b8dcc6';
      g.beginPath(); g.ellipse(X, Y, T * .23, T * .1, 0, 0, TAU); g.fill();
      g.globalAlpha = .75 * a; g.fillStyle = '#f2fff6';
      g.beginPath(); g.ellipse(X - T * .07, Y - T * .025, T * .06, T * .022, 0, 0, TAU); g.fill();
    }
    g.restore();
  }

  /** Destello en forma de estrella cuando un enemigo empieza a avisar de su ataque. */
  destelloAviso(X, Y, k) {
    if (k >= 1) return;
    const g = this.g, T = this.tile, f = Math.sin(k * Math.PI), s = f * T * .5;
    if (s < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = f;
    g.drawImage(this.spr.luzBlanca, X - s * 1.2, Y - s * 1.2, s * 2.4, s * 2.4);
    g.translate(X, Y); g.rotate(k * 1.2);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * .16 : s, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
    g.restore();
  }

  /** Marca suave de aterrizaje de Lunar: un óvalo que respira y unos puntos que dibujan el arco del salto. */
  prevision(r, p, t) {
    const g = this.g, T = this.tile;
    const latido = .5 + .5 * Math.sin(t * 5);
    const color = p.pisoton ? '255,226,120' : '200,225,255';
    g.save();
    g.lineWidth = T * .045;
    g.strokeStyle = `rgba(${color},${.45 + latido * .25})`;
    g.fillStyle = `rgba(${color},${.08 + latido * .06})`;
    const R = T * (.3 + latido * .03);
    g.beginPath(); g.ellipse(this.px(p.x), this.py(p.y), R, R * .48, 0, 0, TAU); g.fill(); g.stroke();
    // El arco: cinco puntos de la parábola, que se desplazan hacia el destino.
    g.fillStyle = `rgba(${color},.55)`;
    const d = Math.hypot(p.x - r.x, p.y - r.y), alto = Math.min(.9, .35 + d * .25);
    for (let i = 0; i < 5; i++) {
      const k = (i + (t * 1.6) % 1) / 5;
      if (k < .12 || k > .9) continue;
      const x = r.x + (p.x - r.x) * k, y = r.y + (p.y - r.y) * k - Math.sin(Math.PI * k) * alto;
      g.beginPath(); g.arc(this.px(x), this.py(y), T * .045, 0, TAU); g.fill();
    }
    g.restore();
  }

  marca(e, t) {
    const g = this.g, T = this.tile, [bx, by] = e.blanco;
    const k = e.estado === 'apunta' ? Math.min(1, e.t / .8) : e.estado === 'agacha' ? Math.min(1, e.t / .62) : 1;
    const R = (e.tipo === 'jefe' ? .95 : e.tipo === 'saltamontes' ? 1.05 : .55) * T * (1.4 - k * .4);
    g.save();
    g.translate(this.px(bx), this.py(by));
    g.strokeStyle = `rgba(255,70,50,${.35 + k * .5})`;
    g.lineWidth = T * .06;
    g.beginPath(); g.ellipse(0, 0, R, R * .5, 0, 0, TAU); g.stroke();
    g.fillStyle = `rgba(255,70,50,${.08 + k * .14})`; g.fill();
    g.rotate(t * 3);
    for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(R * .55, 0); g.lineTo(R * .85, 0); g.stroke(); }
    g.restore();
  }

  proyectil(p, t) {
    const g = this.g, T = this.tile, X = this.px(p.x), Y = this.py(p.y) - .35 * T;
    const a = Math.atan2(p.vy, p.vx);
    if (p.tipo === 'barro') {
      // Bola de barro con su goteo detrás (dorada si la ha devuelto el escudo).
      this.sombra(p.x, p.y + .1, .1, .04, .22);
      if (p.de === 'rana') { g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(this.spr.luzAmarilla, X - T * .4, Y - T * .4, T * .8, T * .8); g.restore(); }
      g.fillStyle = '#5a3c20';
      for (let i = 2; i >= 1; i--) { g.beginPath(); g.arc(X - Math.cos(a) * T * .13 * i, Y - Math.sin(a) * T * .13 * i, T * (.065 - i * .016), 0, TAU); g.fill(); }
      g.beginPath(); g.arc(X, Y, T * .12, 0, TAU);
      g.fillStyle = '#6b4a2a'; g.fill(); g.strokeStyle = '#2b1a0f'; g.lineWidth = T * .025; g.stroke();
      g.fillStyle = 'rgba(255,230,190,.6)'; g.beginPath(); g.arc(X - T * .035, Y - T * .04, T * .035, 0, TAU); g.fill();
      return;
    }
    this.sombra(p.x, p.y + .1, .12, .05, .2);
    g.save(); g.translate(X, Y); g.rotate(a);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(p.de === 'rana' ? this.spr.luzAmarilla : this.spr.luzRoja, -T * .45, -T * .45, T * .9, T * .9);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = p.de === 'rana' ? '#ffe9a0' : '#3a2a10';
    g.beginPath(); g.moveTo(T * .22, 0); g.lineTo(-T * .14, -T * .06); g.lineTo(-T * .14, T * .06); g.closePath(); g.fill();
    g.restore();
  }

  objeto(o, t) {
    const g = this.g, T = this.tile;
    const b = Math.sin(o.fase * 3) * .08;
    if (o.vida < 2.5 && Math.floor(t * 10) % 2 === 0) return;
    if (o.tipo === 'luz') {
      const X = this.px(o.x + Math.sin(o.fase * 1.7) * .12), Y = this.py(o.y) - (.45 + b) * T;
      this.sombra(o.x, o.y, .1, .04, .15);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.drawImage(this.spr.luzAmarilla, X - T * .55, Y - T * .55, T * 1.1, T * 1.1);
      g.restore();
      g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(X, Y, T * .06, 0, TAU); g.fill();
    } else if (o.tipo === 'corazon') {
      this.sombra(o.x, o.y, .16, .06, .2);
      dibujarObjeto(g, 'corazon-suelto', this.px(o.x), this.py(o.y) - (.35 + b) * T, T * .42, t);
    } else dibujarObjeto(g, o.tipo, this.px(o.x), this.py(o.y) - (.35 + b) * T, T * .5, t);
  }

  arbol(a, t) {
    const s = a.escala, balanceo = Math.sin(t * .8 + a.x * .7 + a.y) * .012;
    // El árbol pintado se mece desde las raíces; si no cargó, el árbol hecho a pinceladas.
    if (this.pintado('arbol' + (a.v + 1), a.x + a.dx, a.y + .3, { escalaX: s, escalaY: s, giro: balanceo, flip: a.flip })) return;
    this.sprite(this.cosas['arbol' + a.v], a.x + a.dx, a.y + .36, { ancla: .907, escalaX: s, escalaY: s, giro: balanceo, flip: a.flip });
  }

  /** Lotos que flotan (adorno). */
  loto(d, t) {
    const g = this.g, T = this.tile, c = this.spr['loto' + d.v];
    if (!c) return;
    const b = Math.sin(t * 1.1 + d.fase) * .02, w = T * d.s * 1.3;
    g.drawImage(this.spr.hoja, this.px(d.x) - w * .6, this.py(d.y) - w * .05 + b * T, w * 1.2, w * .6);
    g.drawImage(c, this.px(d.x) - w * .5, this.py(d.y) - w * .62 + b * T, w, w);
  }

  /** Juncos en el agua y setas que brillan (adorno; se ordenan con los personajes). */
  decorado(d, t) {
    const g = this.g, T = this.tile;
    if (d.tipo === 'juncos') {
      const c = this.spr.juncos, w = c.width / this.dpr * d.s, h = c.height / this.dpr * d.s;
      const b = Math.sin(t * 1.2 + d.fase) * .035;
      g.save(); g.translate(this.px(d.x), this.py(d.y)); g.transform(d.flip ? -1 : 1, 0, b, 1, 0, 0);
      g.drawImage(c, -w / 2, -h * .96, w, h);
      g.restore();
    } else if (d.tipo === 'setas') {
      const c = d.color === 'turquesa' ? this.cosas.setasTurquesa : this.cosas.setasNaranja, w = T * .9 * d.s;
      g.save(); g.translate(this.px(d.x), this.py(d.y)); if (d.flip) g.scale(-1, 1);
      g.drawImage(c, -w / 2, -w * .82, w, w);
      g.restore();
    }
  }

  antorcha(a, t) {
    const g = this.g, T = this.tile, X = this.px(a.x), Y = this.py(a.y) - .3 * T;
    g.fillStyle = '#3b2a1c'; g.fillRect(X - T * .05, Y, T * .1, T * .28);
    g.fillStyle = '#7a5a2a'; g.fillRect(X - T * .1, Y - T * .02, T * .2, T * .07);
    const f = Math.sin(t * 13 + a.fase) * .5 + Math.sin(t * 7.3 + a.fase * 2) * .5;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.drawImage(this.spr.luzNaranja, X - T * .5, Y - T * .62, T, T);
    g.fillStyle = '#ffb347';
    g.beginPath(); g.moveTo(X - T * .08, Y); g.quadraticCurveTo(X, Y - T * (.36 + f * .06), X + T * .08, Y); g.fill();
    g.fillStyle = '#fff2b0';
    g.beginPath(); g.moveTo(X - T * .04, Y); g.quadraticCurveTo(X, Y - T * (.2 + f * .04), X + T * .04, Y); g.fill();
    g.restore();
  }

  /** Cosas que van al ras del suelo. */
  cosaPlana(c, av, t) {
    const g = this.g, T = this.tile, C = this.cosas, X = this.px(c.tx), Y = this.py(c.ty);
    if (c.tipo === 'placa') {
      const img = c.pulsada ? C.placaOn : (c.pesada ? C.placaPesada : C.placa);
      g.drawImage(img, X, Y, T, T);
      if (c.pulsada) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 + Math.sin(t * 4) * .15; g.drawImage(this.spr.luzCian, X - T * .25, Y - T * .25, T * 1.5, T * 1.5); g.restore(); }
    } else if (c.tipo === 'puente') {
      const k = c.extension ?? 0;
      if (k <= 0) return;
      // Las tablas aparecen desde el centro.
      g.save();
      g.globalAlpha = Math.min(1, k * 1.5);
      const h = T * k;
      g.drawImage(C.puente, X, Y + (T - h) / 2, T, h);
      // Barandillas por fuera.
      const hay = dx => av.cosas.some(o => o.tipo === 'puente' && o.tx === c.tx + dx && o.ty === c.ty);
      for (const dx of [-1, 1]) {
        if (hay(dx)) continue;
        const bx = dx < 0 ? X - T * .04 : X + T * .92;
        g.fillStyle = '#24160b'; g.fillRect(bx, Y + (T - h) / 2, T * .12, h);
        g.fillStyle = 'rgba(255,220,170,.25)'; g.fillRect(bx + T * .02, Y + (T - h) / 2, T * .03, h);
      }
      g.restore();
    } else if (c.tipo === 'nenufar') {
      const b = Math.sin(t * 1.3 + c.tx * 2.1 + c.ty) * .03;
      const lunar = av.ranas.lunar;
      const pisado = Math.floor(lunar.x) === c.tx && Math.floor(lunar.y) === c.ty && !lunar.salto ? .06 : 0;
      const h = this.spr.hoja, w = h.width / this.dpr, hh = h.height / this.dpr;
      g.save();
      g.translate(X + T / 2, Y + T * .55 + pisado * T);
      g.rotate(Math.sin(t * .6 + c.tx) * .04);
      g.scale(1 + b - pisado, 1 + b - pisado);
      g.fillStyle = 'rgba(0,12,18,.35)'; g.beginPath(); g.ellipse(T * .04, T * .06, w * .5, hh * .5, 0, 0, TAU); g.fill();
      g.drawImage(h, -w / 2, -hh / 2, w, hh);
      g.restore();
    } else if (c.tipo === 'carpa') {
      this.carpa(c, av, t);
    } else if (c.tipo === 'flotante') {
      const b = Math.sin(t * 1.6 + c.tx) * .03;
      const caer = c.t < .35 ? 1 - c.t / .35 : 0;
      g.save(); g.translate(X + T / 2, Y + T / 2 + b * T - caer * T * .5);
      g.globalAlpha = 1 - caer * .3;
      const v = this.spr.troncoV, w = v.width / this.dpr, h = v.height / this.dpr;
      g.drawImage(v, -w / 2, -h / 2, w, h);
      g.restore();
      if (c.t < 1.2) { g.strokeStyle = `rgba(230,250,255,${.6 * (1 - c.t / 1.2)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(X + T / 2, Y + T / 2, T * (.5 + c.t), T * (.25 + c.t * .5), 0, 0, TAU); g.stroke(); }
    }
  }

  /** Cosas con altura (se ordenan con los personajes). */
  cosaAlta(c, av, t) {
    const g = this.g, T = this.tile, C = this.cosas;
    let x = c.x, y = c.y;
    if (c.desde && c.deslizar !== undefined && c.deslizar < 1) {
      const k = 1 - Math.pow(1 - c.deslizar, 2);
      x = c.desde[0] + (c.x - c.desde[0]) * k; y = c.desde[1] + (c.y - c.desde[1]) * k;
    }
    const X = this.px(x), Y = this.py(y);
    switch (c.tipo) {
      case 'roca': g.drawImage(C.roca, X - T * .62, Y - T * .78, T * 1.24, T * 1.24); break;
      case 'tronco': { const c2 = this.spr.tronco, w = c2.width / this.dpr, h = c2.height / this.dpr; g.drawImage(c2, X - w / 2, Y - h * .55, w, h); break; }
      case 'bloque': g.drawImage(C.bloque, X - T * .52, Y - T * .9, T * 1.04, T * 1.38); break;
      case 'juncos':
        if (c.vivo) {
          const j = this.spr.juncos, w = j.width / this.dpr * .85, h = j.height / this.dpr * .85, b = Math.sin(t * 1.4 + c.tx * 1.3 + c.ty) * .04;
          // La presa de la acequia: una mata más espesa, con ramas y hojas atascadas, y el agua que se arremolina.
          const matas = c.presa ? [[-.22, .92, 1], [.24, .84, -1], [.02, 1.06, 1]] : [[0, 1, (c.tx + c.ty) % 2 ? -1 : 1]];
          if (c.presa) this.atasco(c, X, Y, t);
          for (const [dx, k, f] of matas) {
            g.save(); g.translate(X + dx * T, Y + T * .42); g.transform(f, 0, b * (1 + dx), 1, 0, 0); g.drawImage(j, -w * k / 2, -h * k * .96, w * k, h * k); g.restore();
          }
        }
        else if (!c.presa) g.drawImage(C.juncosCortados, X - T * .5, Y - T * .3, T, T * .7); // la presa se la lleva el agua
        break;
      case 'vasija': if (c.vivo) g.drawImage(C.vasija, X - T * .4, Y - T * .78, T * .8, T * 1.1); break;
      case 'cofre': {
        if (c.escondido) break;
        // Cerrado y abierto comparten rectángulo: la base no se mueve al abrirlo.
        if (!this.pintado(c.abierto ? 'cofreAbierto' : 'cofre', x, y + .3)) g.drawImage(c.abierto ? C.cofreAbierto : C.cofre, X - T * .55, Y - T * .85, T * 1.1, T * 1.15);
        if (!c.abierto && Math.sin(t * 2 + c.tx) > .6) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .4; g.drawImage(this.spr.luzAmarilla, X - T * .3, Y - T * .9, T * .6, T * .6); g.restore(); }
        break;
      }
      case 'cartel': g.drawImage(C.cartel, X - T * .5, Y - T * 1.05, T, T * 1.2); break;
      case 'seta': { const c2 = this.nivel.mazmorra ? C.setasTurquesa : C.setasNaranja; g.drawImage(c2, X - T * .45, Y - T * .5, T * .9, T * .9); break; }
      case 'flores': break; // pintadas en el suelo
      case 'renacuajo': this.renacuajo(c, av, t); break;
      case 'cerradura': {
        if (c.abierta) break;
        const w = (c.w ?? 1) * T;
        g.drawImage(C.cerradura, this.px(c.tx), this.py(c.ty) - T * .35, w, T * 1.35);
        break;
      }
      case 'puerta': {
        const w = (c.w ?? 1) * T, k = c.abierta ?? 0;
        if (k >= .99) break;
        const h = T * 1.35 * (1 - k);
        g.drawImage(C.reja, 0, 0, C.reja.width, C.reja.height * (1 - k), this.px(c.tx), this.py(c.ty) - T * .35, w, h);
        break;
      }
      case 'edificio': this.molino(c, av, t); break;
      default: break;
    }
  }

  /**
   * La Abuela Carpa, bajo el agua junto a la orilla: su dibujo con el tono del agua encima, que se mece despacio,
   * con ondas y burbujas en la boca. Mientras habla (carpaHabla, lo pone juego.mjs) se asoma: sube desde la línea
   * del agua, mirando a la rana. Sin los dibujos, la de código.
   */
  carpa(c, av, t) {
    // Si espera a que llegue el agua del caz, aún no está; cuando llega, sube despacio desde el fondo.
    if (c.espera) { c.llegaEn = -1; return; }
    if (c.llegaEn === -1) c.llegaEn = t;
    const llega = c.llegaEn > 0 ? clamp((t - c.llegaEn) / 1.6, 0, 1) : 1;
    const dt = clamp(t - (this.carpaT ?? t), 0, .1);
    this.carpaT = t;
    const antes = this.asoma ?? 0;
    this.asoma = clamp(antes + (this.carpaHabla ? dt * 1.8 : -dt * 1.4), 0, 1);
    if (!this.spr['carpa:agua']) { this.carpaDeCodigo(c, t); return; }
    const g = this.g, T = this.tile, a = this.asoma * this.asoma * (3 - 2 * this.asoma), bajo = (1 - a) * llega;
    const x = c.tx + .5 + Math.sin(t * .45) * .15, y = c.ty + .55;
    if (bajo > .01) {
      // Sombra honda y la carpa bajo el agua.
      g.fillStyle = `rgba(8,14,10,${.3 * bajo})`;
      g.beginPath(); g.ellipse(this.px(x + .08), this.py(y + .12), T * 1.05, T * .3, 0, 0, TAU); g.fill();
      this.pintado('carpa:agua', x, y, { giro: Math.sin(t * .45 + 1) * .05, escalaY: 1 + Math.sin(t * 2.2) * .025, alfa: .82 * bajo });
      // Ondas que salen de la boca, y burbujas que suben.
      const bx = this.px(x + PINTADOS.carpa[1] * BOCA_CARPA), by = this.py(y);
      const k = (t * .35) % 1;
      g.strokeStyle = `rgba(225,248,255,${.5 * (1 - k) * bajo})`; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(bx, by, T * (.15 + k * .6), T * (.07 + k * .28), 0, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(230,250,255,.7)';
      for (let i = 0; i < 3; i++) {
        const f = (t * .6 + i / 3) % 1;
        g.globalAlpha = (1 - f) * bajo;
        g.beginPath(); g.arc(bx + Math.sin(t * 3 + i * 2) * T * .05, by - f * T * .35, T * (.025 + i * .01), 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (a < .01) return;
    // Asomada: al empezar a subir, mira hacia la rana activa (el dibujo mira a la izquierda).
    const r = av.ranas[av.activa];
    if (antes === 0 || this.carpaMira === undefined) this.carpaMira = Boolean(r && r.x > x + .3);
    const wx = c.tx + .5, wy = c.ty + .8, X = this.px(wx), Y = this.py(wy);
    // Lo que queda bajo el agua: una mancha oscura; y la carpa, que sube recortada en la línea del agua.
    g.fillStyle = `rgba(14,30,30,${.3 * a})`;
    g.beginPath(); g.ellipse(X, Y + T * .12, T * .95, T * .24, 0, 0, TAU); g.fill();
    g.save();
    g.beginPath(); g.rect(X - T * 1.6, Y - T * 2.2, T * 3.2, T * 2.2); g.clip();
    this.pintado('carpa-asoma', wx, wy, { flip: this.carpaMira, alto: -bajo * 1.35 + Math.sin(t * 1.3) * .035 * a, alfa: Math.min(1, a * 1.6) });
    g.restore();
    // Espuma en la línea del agua y ondas que se abren.
    g.strokeStyle = `rgba(235,250,255,${.55 * a})`; g.lineWidth = Math.max(1.5, T * .045);
    g.beginPath(); g.ellipse(X, Y, T * .92, T * .15, 0, 0, TAU); g.stroke();
    const k = (t * .5) % 1;
    g.strokeStyle = `rgba(225,248,255,${.4 * a * (1 - k)})`; g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(X, Y, T * (1 + k * .7), T * (.18 + k * .2), 0, 0, TAU); g.stroke();
  }

  carpaDeCodigo(c, t) {
    const g = this.g, T = this.tile;
    const X = this.px(c.tx) + T * .5 + Math.sin(t * .45) * T * .15, Y = this.py(c.ty) + T * .55;
    const cola = Math.sin(t * 2.2) * .28, cuerpo = (rx, ry) => { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); };
    g.save();
    g.translate(X, Y);
    g.rotate(Math.sin(t * .45 + 1) * .05);
    // Sombra honda y cuerpo bronce, medio borrados por el agua.
    g.fillStyle = 'rgba(12,10,4,.38)'; cuerpo(T * .86, T * .3); g.fill();
    g.save(); g.translate(-T * .7, 0); g.rotate(cola);
    g.fillStyle = 'rgba(150,92,34,.5)';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-T * .2, -T * .1, -T * .38, -T * .26); g.quadraticCurveTo(-T * .26, 0, -T * .38, T * .26); g.quadraticCurveTo(-T * .2, T * .1, 0, 0); g.fill();
    g.restore();
    const lomo = g.createLinearGradient(0, -T * .24, 0, T * .24);
    lomo.addColorStop(0, 'rgba(120,72,24,.62)'); lomo.addColorStop(.45, 'rgba(196,132,52,.55)'); lomo.addColorStop(1, 'rgba(232,186,110,.4)');
    g.fillStyle = lomo; cuerpo(T * .72, T * .23); g.fill();
    // Escamas: unos arcos claros.
    g.strokeStyle = 'rgba(255,226,160,.22)'; g.lineWidth = Math.max(1, T * .02);
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-T * .38 + i * T * .17, -T * .02, T * .09, -1.1, 1.1); g.stroke(); }
    // Aleta del lomo, ojo y bigotes.
    g.strokeStyle = 'rgba(90,52,18,.5)'; g.lineWidth = T * .05; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-T * .35, -T * .2); g.quadraticCurveTo(-T * .05, -T * .32, T * .22, -T * .2); g.stroke();
    g.fillStyle = 'rgba(255,244,214,.8)'; g.beginPath(); g.arc(T * .52, -T * .06, T * .055, 0, TAU); g.fill();
    g.fillStyle = 'rgba(30,20,8,.85)'; g.beginPath(); g.arc(T * .535, -T * .06, T * .028, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(120,80,30,.55)'; g.lineWidth = Math.max(1, T * .025);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(T * .68, T * .04); g.quadraticCurveTo(T * .8, T * (.1 + s * .04), T * .78 + Math.sin(t * 2 + s) * T * .03, T * (.2 + s * .05)); g.stroke(); }
    g.restore();
    // Ondas que salen de la boca, y burbujas que suben.
    const bx = X + T * .7, by = Y;
    const k = (t * .35) % 1;
    g.strokeStyle = `rgba(225,248,255,${.5 * (1 - k)})`; g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(bx, by, T * (.15 + k * .6), T * (.07 + k * .28), 0, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(230,250,255,.7)';
    for (let i = 0; i < 3; i++) {
      const f = (t * .6 + i / 3) % 1;
      g.globalAlpha = 1 - f;
      g.beginPath(); g.arc(bx + Math.sin(t * 3 + i * 2) * T * .05, by - f * T * .35, T * (.025 + i * .01), 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }

  /**
   * Pecas o Bruma (según la bandera) en su charco. Antes de hablar con ellos se mecen con una «?» encima;
   * después dan saltitos de alegría. Miran hacia la rana activa. Sin los dibujos, renacuajos de código.
   */
  renacuajo(c, av, t) {
    const g = this.g, T = this.tile, X = this.px(c.x), Y = this.py(c.y);
    g.drawImage(this.cosas.charco, X - T * .5, Y - T * .28, T, T * .6);
    const k = c.bandera === 'bruma' ? 'bruma' : 'pecas';
    if (this.spr[k]) {
      const fase = c.x * 1.7, r = av.ranas[av.activa];
      // Pecas mira a la derecha y Bruma a la izquierda; se dan la vuelta hacia la rana.
      const mira = k === 'pecas' ? 1 : -1, flip = r ? (r.x - c.x) * mira < -.2 : false;
      const salto = c.rescatado ? Math.abs(Math.sin(t * 3.4 + fase)) * .2 : 0;
      const respira = Math.sin(t * 2.2 + fase);
      g.fillStyle = `rgba(10,24,20,${.32 - salto * .6})`;
      g.beginPath(); g.ellipse(X, Y + T * .06, T * (.3 - salto * .4), T * (.09 - salto * .1), 0, 0, TAU); g.fill();
      // Una onda pequeña en el charco.
      const o = (t * .45 + fase) % 1;
      g.strokeStyle = `rgba(225,248,255,${.35 * (1 - o)})`; g.lineWidth = 1;
      g.beginPath(); g.ellipse(X, Y + T * .06, T * (.18 + o * .25), T * (.06 + o * .08), 0, 0, TAU); g.stroke();
      this.pintado(k, c.x, c.y + .08, { flip, alto: salto + (c.rescatado ? 0 : respira * .02), escalaY: 1 + respira * .025, escalaX: 1 - respira * .015 });
      if (!c.rescatado) {
        g.fillStyle = '#fff'; g.font = `800 ${Math.round(T * .34)}px system-ui, sans-serif`; g.textAlign = 'center';
        g.fillText('?', X, Y - T * 1.02 + Math.sin(t * 3) * 3); g.textAlign = 'start';
      }
      return;
    }
    const n = c.rescatado ? 1 : 0;
    for (let i = 0; i < 2 + n; i++) {
      const a = t * (1.3 + i * .4) + i * 2.1;
      const px = X + Math.cos(a) * T * .18, py = Y + Math.sin(a) * T * .07 - T * .02;
      g.save(); g.translate(px, py); g.rotate(a + Math.PI / 2);
      g.fillStyle = '#2b2a1e';
      g.beginPath(); g.ellipse(0, 0, T * .09, T * .07, 0, 0, TAU); g.fill();
      g.strokeStyle = '#2b2a1e'; g.lineWidth = T * .04; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-T * .07, 0); g.quadraticCurveTo(-T * .15, Math.sin(t * 12 + i) * T * .05, -T * .22, 0); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(T * .04, -T * .025, T * .02, 0, TAU); g.fill();
      g.restore();
    }
    if (!c.rescatado) {
      g.fillStyle = '#fff'; g.font = `800 ${Math.round(T * .34)}px system-ui, sans-serif`; g.textAlign = 'center';
      g.fillText('?', X, Y - T * .55 + Math.sin(t * 3) * 3); g.textAlign = 'start';
    }
  }

  /** Dónde va el molino pintado: la puerta centrada en el camino y el umbral en el borde de su casilla. */
  sitioMolino(c) {
    const u = PINTADOS.molino[1] / 1024, px = c.tx + (c.puerta ?? c.w / 2), suelo = c.ty + c.h + .02;
    return { u, px, suelo, x0: px - MOLINO.puerta[0] * u, y0: suelo - MOLINO.puerta[1] * u };
  }

  /** Ventanas y farol del molino que brillan al anochecer: [x, y, fuerza, radio] en casillas. */
  lucesMolino(c) {
    if (this.spr.molino) {
      const { u, x0, y0 } = this.sitioMolino(c);
      return MOLINO.ventanas.map(([x, y, f]) => [x0 + x * u, y0 + y * u, f * .4, 1.5]);
    }
    const x0 = c.tx + (c.puerta ?? c.w / 2) - 3;
    return LUCES_MOLINO.map(([x, y, cual]) => [x0 + x, c.ty + y, cual === 'farol' ? .55 : .42, cual === 'farol' ? 1.3 : 1.7]);
  }

  molino(c, av, t) {
    const g = this.g, T = this.tile, C = this.cosas;
    // La rueda gira cuando vuelve la Piedra Cantora: cruje, arranca despacio y tiembla con cada nota que da.
    // El ángulo sigue el reloj del dibujo, así que no se para mientras alguien habla.
    const m = av.molino;
    let gira, ang, nota = null;
    if (m) {
      const dt = clamp(t - (this.ruedaT ?? t), 0, .1);
      this.ruedaT = t;
      this.ruedaAng = (this.ruedaAng ?? 0) + m.vel * dt;
      const q = m.t - RUEDA.cruje, sacudida = m.arranca && q > 0 && q < .6 ? Math.sin(q * 30) * .07 * (1 - q / .6) : 0;
      ang = this.ruedaAng + sacudida + Math.sin(t * .7) * .03 * clamp(1 - m.vel * 8, 0, 1);
      gira = m.vel > .3;
      const k = av.tiempo - m.notaEn;
      if (k >= 0 && k < 1) nota = { k, fuerza: m.fuerza ?? .55 };
    } else {
      gira = av.objetosClave?.has('piedra-cantora');
      ang = gira ? t * 1.2 : Math.sin(t * .7) * .03;
    }
    if (this.spr.molino) {
      const { u, px, suelo, x0, y0 } = this.sitioMolino(c);
      this.pintado('molino', px, suelo);
      if (this.spr.rueda) this.rueda(x0 + MOLINO.eje[0] * u, y0 + MOLINO.eje[1] * u, ang, gira, t, nota, av.cauce?.[0]);
      if (!av.banderas.has('jefe:molino')) this.cera(x0 + MOLINO.puertaX[0] * u, x0 + MOLINO.puertaX[1] * u, y0 + 700 * u, t);
      return;
    }
    // Sin el dibujo: el molino hecho a pinceladas, de 6 casillas, con la puerta en el mismo sitio.
    const X = this.px(c.tx + (c.puerta ?? c.w / 2) - 3), Y = this.py(c.ty);
    const w = 6 * T, h = c.h * T;
    const rx = X + w + T * .45, ry = Y + h * .55;
    g.save(); g.translate(rx, ry);
    g.fillStyle = '#1e130a';
    g.beginPath(); g.ellipse(0, 0, T * .3, T * 1.55, 0, 0, TAU); g.fill();
    g.strokeStyle = '#6e4c2c'; g.lineWidth = T * .09;
    g.beginPath(); g.ellipse(0, 0, T * .26, T * 1.45, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 10; i++) {
      const a = ang + i * TAU / 10, yy = Math.sin(a) * T * 1.42, frente = Math.cos(a);
      if (frente < -.2) continue;
      g.fillStyle = frente > .5 ? '#9a6e42' : '#5e4026';
      g.fillRect(-T * .36, yy - T * .06, T * .72, T * .12);
    }
    g.fillStyle = '#d0b070'; g.beginPath(); g.arc(0, 0, T * .1, 0, TAU); g.fill();
    g.restore();
    g.drawImage(C.molino, X - T * .2, Y - T * 2.1, w + T * .4, h + T * 2.1);
    if (!av.banderas.has('jefe:molino')) this.cera(c.tx + (c.puerta ?? c.w / 2) - .45, c.tx + (c.puerta ?? c.w / 2) + .45, c.ty + c.h - .9, t);
  }

  /** La rueda pintada: gira alrededor del buje y después se aplasta en horizontal para verla de canto.
   *  El eje sale del encaje del muro; la parte de abajo queda bajo el agua del canal. */
  rueda(xe, ye, ang, gira, t, nota = null, caz = null) {
    const g = this.g, T = this.tile, c = this.spr.rueda, w = c.width / this.dpr, h = c.height / this.dpr;
    const [, , ax, ay] = PINTADOS.rueda;
    let X = this.px(xe + MOLINO.hueco), Y = this.py(ye);
    const Xe = this.px(xe), agua = this.py(ye + .8);
    this.baseRueda = [xe + MOLINO.hueco, ye + .8];
    // Con cada nota la madera tiembla (se ve aunque se juegue sin sonido); la primera, más.
    const tiembla = nota ? nota.fuerza * Math.exp(-nota.k * 4.5) : 0;
    if (tiembla > .01) { X += Math.sin(t * 83) * T * .045 * tiembla; Y += Math.cos(t * 71) * T * .028 * tiembla; }
    g.fillStyle = '#24160b'; g.fillRect(Xe, Y - T * .07, X - Xe, T * .14);
    g.fillStyle = 'rgba(255,214,150,.3)'; g.fillRect(Xe, Y - T * .07, X - Xe, T * .035);
    const pinta = (img, dx, alfa) => {
      g.save(); g.globalAlpha = alfa; g.translate(X + dx, Y); g.scale(.38, 1); g.rotate(ang);
      g.drawImage(img, -w * ax, -h * ay, w, h); g.restore();
    };
    pinta(this.spr.ruedaFondo, T * .15, .9);
    pinta(c, 0, 1);
    // Lo que queda bajo el agua: encima, otra vez el agua del canal (sin recortes, que cuestan en el iPhone).
    // Mientras el caz va seco, el agua se queda en el canal (no tapa el lecho seco que hay debajo).
    const N = this.nivel, ax0 = xe + MOLINO.hueco - .75, ay0 = ye + .8, an = 1.6, hasta = caz ? clamp(caz.y - ay0, .05, .45) : .45;
    const al = caz ? hasta + (.45 - hasta) * caz.lleno : .45;
    g.globalAlpha = .74;
    g.drawImage(N.suelo, ax0 * N.S, ay0 * N.S, an * N.S, al * N.S, this.px(ax0), agua, an * T, al * T);
    g.globalAlpha = 1;
    // Espuma donde la rueda entra en el agua (más viva cuando gira).
    const k = gira ? 1 : .35;
    g.fillStyle = `rgba(225,245,250,${.32 * k + Math.sin(t * 6) * .05 * k})`;
    g.beginPath(); g.ellipse(X + T * .05, agua, T * (.42 + Math.sin(t * 4.3) * .04), T * .09, 0, 0, TAU); g.fill();
    if (gira) for (let i = 0; i < 4; i++) {
      const f = (t * 1.6 + i / 4) % 1;
      g.fillStyle = `rgba(230,248,255,${.6 * (1 - f)})`;
      g.beginPath(); g.arc(X + T * (.3 + f * .25) * (i % 2 ? 1 : -1), agua - T * (.25 * Math.sin(f * Math.PI)), T * .04, 0, TAU); g.fill();
    }
    // Y la nota se ve: arcos que suben de la rueda sobre el agua del canal.
    if (nota && nota.k < .9) {
      g.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const q = nota.k / .9 - i * .18;
        if (q <= 0) continue;
        g.strokeStyle = `rgba(255,236,196,${.75 * nota.fuerza * (1 - q)})`; g.lineWidth = Math.max(1.5, T * .055 * (1 - q * .6));
        g.beginPath(); g.arc(X, Y, T * (.95 + q * 1.1), -Math.PI / 2 - .6, -Math.PI / 2 + .6); g.stroke();
      }
    }
  }

  /** Cera de la Avispa sellando la puerta (hasta vencerla): una tira con gotas que cuelgan. */
  cera(xa, xb, y, t) {
    const g = this.g, T = this.tile, X0 = this.px(xa), X1 = this.px(xb), Y = this.py(y);
    const gotas = [];
    for (let i = 0; i < 6; i++) gotas.push([X0 + (X1 - X0) * (i + .5) / 6, T * (.12 + ((i * 37) % 5) * .055) + Math.sin(t * .5 + i) * T * .012]);
    g.fillStyle = 'rgba(70,35,5,.45)';
    g.beginPath(); g.roundRect(X0 - T * .03, Y - T * .06, X1 - X0 + T * .06, T * .22, T * .1); g.fill();
    g.fillStyle = '#e3a12a';
    g.beginPath(); g.roundRect(X0 - T * .06, Y - T * .12, X1 - X0 + T * .12, T * .22, T * .1); g.fill();
    for (const [x, l] of gotas) {
      g.beginPath(); g.ellipse(x, Y + l * .5, T * .045, l * .5 + T * .02, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(x, Y + l + T * .01, T * .05, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(255,238,170,.8)';
    g.beginPath(); g.roundRect(X0, Y - T * .095, X1 - X0, T * .04, T * .02); g.fill();
    for (const [x, l] of gotas) { g.beginPath(); g.arc(x - T * .015, Y + l - T * .005, T * .016, 0, TAU); g.fill(); }
  }

  /** Luz del ambiente: atardecer en la orilla, oscuridad con antorchas bajo el molino. */
  luz(av, t, fx) {
    const g = this.g, N = this.nivel, T = this.tile;
    const x0 = this.ox - 2, x1 = this.ox + this.vistaW + 2, y0 = this.oy - 2, y1 = this.oy + this.vistaH + 3;
    const ve = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const setas = [];
    for (const d of N.deco.altas) if (d.tipo === 'setas' && ve(d.x, d.y)) setas.push([d.x, d.y - .3 * d.s, d.color, d.fase, d.s]);
    for (const c of av.cosas) if (c.tipo === 'seta' && ve(c.x, c.y)) setas.push([c.x, c.y - .2, N.mazmorra ? 'turquesa' : 'naranja', c.tx, 1]);
    if (!N.mazmorra) {
      // Anochecer: los bordes de la pantalla más fríos y oscuros.
      if (!this.atardecer || this.atardecer.w !== this.ancho || this.atardecer.h !== this.alto) {
        const c = lienzo(this.ancho, this.alto), q = c.getContext('2d');
        const gr = q.createLinearGradient(0, 0, 0, this.alto);
        gr.addColorStop(0, 'rgba(255,170,100,.10)'); gr.addColorStop(.45, 'rgba(255,200,150,0)'); gr.addColorStop(1, 'rgba(30,40,100,.16)');
        q.fillStyle = gr; q.fillRect(0, 0, c.width, c.height);
        const v = q.createRadialGradient(this.ancho / 2, this.alto * .48, Math.min(this.ancho, this.alto) * .3, this.ancho / 2, this.alto * .48, Math.max(this.ancho, this.alto) * .72);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(6,10,30,.5)');
        q.fillStyle = v; q.fillRect(0, 0, c.width, c.height);
        this.atardecer = { c, w: this.ancho, h: this.alto };
      }
      g.drawImage(this.atardecer.c, 0, 0);
      // Luces que suman: setas, lotos, ventanas del molino y motas que flotan.
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [x, y, color, fase, s] of setas) {
        g.globalAlpha = (.42 + Math.sin(t * 1.6 + fase) * .12) * s;
        const L = color === 'turquesa' ? this.spr.luzCian : this.spr.luzNaranja, r = T * 1.5 * s;
        g.drawImage(L, this.px(x) - r, this.py(y) - r, r * 2, r * 2);
      }
      for (const d of N.deco.planas) {
        if (!ve(d.x, d.y)) continue;
        g.globalAlpha = .32 + Math.sin(t * 1.3 + d.fase) * .08;
        const r = T * .9;
        g.drawImage(this.spr.luzRosa, this.px(d.x) - r, this.py(d.y) - r * 1.2, r * 2, r * 2);
      }
      for (const c of av.cosas) {
        if (c.tipo !== 'edificio' || !ve(c.tx + 3, c.ty + 2)) continue;
        for (const [lx, ly, a, rr] of this.lucesMolino(c)) {
          const r = T * rr * (1 + Math.sin(t * 2.3 + lx) * .04);
          g.globalAlpha = a;
          g.drawImage(this.spr.luzNaranja, this.px(lx) - r, this.py(ly) - r, r * 2, r * 2);
        }
      }
      for (const m of N.deco.motas) {
        const x = m.x + Math.sin(t * .31 + m.fase) * .7, y = m.y + Math.cos(t * .23 + m.fase * 1.3) * .5 - .4;
        if (!ve(x, y)) continue;
        const a = Math.max(0, Math.sin(t * 1.7 + m.fase * 3));
        if (a < .05) continue;
        g.globalAlpha = a * .5;
        const r = T * .32;
        g.drawImage(this.spr.luzAmarilla, this.px(x) - r, this.py(y) - r, r * 2, r * 2);
        g.globalAlpha = a * .9; g.fillStyle = '#fff6c0';
        g.fillRect(this.px(x) - 1, this.py(y) - 1, 2, 2);
      }
      g.restore();
      return;
    }
    // Mazmorra: lienzo de sombra a un tercio de resolución, con agujeros de luz.
    const k = 1 / 3, W = Math.ceil(this.ancho * k), H = Math.ceil(this.alto * k);
    if (!this.sombraC || this.sombraC.width !== W || this.sombraC.height !== H) this.sombraC = lienzo(W, H);
    const s = this.sombraC.getContext('2d');
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, W, H);
    s.fillStyle = 'rgba(8,10,26,.74)'; s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = 'destination-out';
    const L = this.spr.luzBlanca;
    const agujero = (x, y, r, a = 1) => { s.globalAlpha = a; s.drawImage(L, this.px(x) * k - r * T * k, this.py(y) * k - r * T * k, r * 2 * T * k, r * 2 * T * k); };
    for (const r of Object.values(av.ranas)) agujero(r.x, r.y - .4, av.activa === r.id ? 4.4 : 3, 1);
    for (const a of N.antorchas) agujero(a.x, a.y - .3, 3.2 + Math.sin(t * 9 + a.fase) * .12, .95);
    for (const o of av.objetos) if (o.tipo === 'luz') agujero(o.x, o.y - .4, 1.1, .8);
    for (const p of av.proyectiles) agujero(p.x, p.y - .3, 1.2, .8);
    for (const c of av.cosas) if (c.tipo === 'placa' && c.pulsada) agujero(c.x, c.y, 1.2, .6);
    for (const [x, y, , fase, sz] of setas) agujero(x, y, 1.7 * sz + Math.sin(t * 1.6 + fase) * .1, .75);
    for (const r of N.deco.rayos) if (ve(r.x, r.y)) { agujero(r.x + .2, r.y + .9, 1.3, .55); agujero(r.x + .45, r.y + 2.2, 1.6, .7); }
    if (fx) for (const l of fx.luces) agujero(l.x, l.y, l.r, l.a);
    s.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.sombraC, 0, 0, W, H, 0, 0, W / k, H / k);
    // Calidez de las antorchas, setas turquesas y rayos de luz que se cuelan del techo.
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .28;
    for (const a of N.antorchas) {
      const X = this.px(a.x), Y = this.py(a.y);
      if (X < -T * 3 || Y < -T * 3 || X > this.ancho + T * 3 || Y > this.alto + T * 3) continue;
      g.drawImage(this.spr.luzNaranja, X - T * 2.6, Y - T * 2.2, T * 5.2, T * 5.2);
    }
    for (const [x, y, , fase, sz] of setas) {
      g.globalAlpha = (.38 + Math.sin(t * 1.6 + fase) * .1) * sz;
      const r = T * 1.4 * sz;
      g.drawImage(this.spr.luzCian, this.px(x) - r, this.py(y) - r, r * 2, r * 2);
    }
    for (const r of N.deco.rayos) {
      if (!ve(r.x, r.y)) continue;
      g.globalAlpha = .13 + Math.sin(t * .7 + r.fase) * .04;
      const w = this.spr.rayo.width / this.dpr, h = this.spr.rayo.height / this.dpr;
      g.save(); g.translate(this.px(r.x), this.py(r.y)); g.rotate(-.18);
      g.drawImage(this.spr.rayo, -w / 2, 0, w, h);
      g.restore();
    }
    g.restore();
  }
}

const PLANAS = new Set(['placa', 'puente', 'nenufar', 'flotante', 'carpa']);

function estrella(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

/** Iconos de objetos (en el suelo, en la pose de trofeo y en el marcador). */
export function dibujarObjeto(g, tipo, x, y, s, t = 0) {
  g.save(); g.translate(x, y);
  if (tipo === 'corazon' || tipo === 'corazon-suelto') {
    g.fillStyle = '#e8344a'; g.strokeStyle = '#7a0f1e'; g.lineWidth = s * .08;
    g.beginPath();
    g.moveTo(0, s * .38);
    g.bezierCurveTo(-s * .62, -s * .02, -s * .38, -s * .52, 0, -s * .2);
    g.bezierCurveTo(s * .38, -s * .52, s * .62, -s * .02, 0, s * .38);
    g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-s * .18, -s * .14, s * .08, s * .05, -.6, 0, TAU); g.fill();
  } else if (tipo === 'llave') {
    g.rotate(-.6);
    g.strokeStyle = '#ffd24a'; g.fillStyle = '#ffd24a'; g.lineWidth = s * .12;
    g.beginPath(); g.arc(0, -s * .25, s * .17, 0, TAU); g.stroke();
    g.fillRect(-s * .05, -s * .1, s * .1, s * .5);
    g.fillRect(0, s * .22, s * .18, s * .08); g.fillRect(0, s * .32, s * .13, s * .07);
  } else if (tipo === 'escudo') {
    g.fillStyle = '#7a4c28'; g.strokeStyle = '#ffd24a'; g.lineWidth = s * .09;
    g.beginPath(); g.moveTo(0, -s * .45); g.quadraticCurveTo(s * .42, -s * .4, s * .38, -s * .05); g.quadraticCurveTo(s * .3, s * .3, 0, s * .48); g.quadraticCurveTo(-s * .3, s * .3, -s * .38, -s * .05); g.quadraticCurveTo(-s * .42, -s * .4, 0, -s * .45); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(40,20,8,.55)'; g.lineWidth = s * .05;
    g.beginPath(); g.moveTo(-s * .15, -s * .25); g.quadraticCurveTo(0, 0, -s * .1, s * .3); g.moveTo(s * .12, -s * .3); g.quadraticCurveTo(s * .2, 0, s * .1, s * .25); g.stroke();
  } else if ((tipo === 'piedra-cantora' || tipo === 'piedra-callada') && PIEDRAS[tipo]) {
    // La piedra pintada (la cantora se mece; la callada, quieta).
    const c = PIEDRAS[tipo], L = s * 1.1, [, , ax, ay] = PINTADOS[tipo];
    if (tipo === 'piedra-cantora') g.rotate(Math.sin(t * 2) * .06);
    g.drawImage(c, -L * ax, -L * ay, L, L);
  } else if (tipo === 'piedra-cantora' || tipo === 'piedra-callada') {
    g.rotate(Math.sin(t * 2) * .1);
    const gr = g.createLinearGradient(-s * .4, -s * .4, s * .4, s * .4);
    gr.addColorStop(0, '#d9fbff'); gr.addColorStop(.5, '#5fd0e8'); gr.addColorStop(1, '#2a6f9a');
    g.fillStyle = gr; g.strokeStyle = '#eaffff'; g.lineWidth = s * .05;
    g.beginPath(); g.moveTo(0, -s * .5); g.lineTo(s * .34, -s * .12); g.lineTo(s * .22, s * .42); g.lineTo(-s * .22, s * .42); g.lineTo(-s * .34, -s * .12); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.beginPath(); g.moveTo(-s * .12, -s * .2); g.quadraticCurveTo(0, -s * .3, s * .12, -s * .2); g.moveTo(-s * .16, 0); g.quadraticCurveTo(0, -s * .1, s * .16, 0); g.stroke();
  } else if (tipo?.startsWith?.('luces') || tipo === 'luz') {
    g.fillStyle = '#fff1a8'; g.beginPath(); g.arc(0, 0, s * .2, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,230,140,.8)'; g.lineWidth = s * .06;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t; g.beginPath(); g.moveTo(Math.cos(a) * s * .28, Math.sin(a) * s * .28); g.lineTo(Math.cos(a) * s * .42, Math.sin(a) * s * .42); g.stroke(); }
  }
  g.restore();
}

/** Ondas de luz del agua (se repiten como patrón y se mueven). */
function pintarOndas(L) {
  const c = lienzo(L, L), g = c.getContext('2d');
  const rnd = azar(42);
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x = rnd() * L, y = rnd() * L, w = L * (.08 + rnd() * .14);
    g.strokeStyle = `rgba(170,225,235,${.16 + rnd() * .26})`;
    g.lineWidth = Math.max(1, L * .012);
    for (const [ox, oy] of [[0, 0], [L, 0], [-L, 0], [0, L], [0, -L]]) {
      g.beginPath(); g.moveTo(x - w + ox, y + oy); g.quadraticCurveTo(x + ox, y - L * .02 + oy, x + w + ox, y + oy); g.stroke();
    }
  }
  return c;
}
