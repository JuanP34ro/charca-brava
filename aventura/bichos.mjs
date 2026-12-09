// Charca Brava · Aventura — los bichos nuevos de la fase 1 (pez escupidor, saltamontes y caracol acorazado),
// dibujados con código una vez, al tamaño de la pantalla. Son provisionales: cuando lleguen los dibujos
// pintados (docs/aventura/DIBUJOS-FASE-1.md) se cambian por ellos sin tocar el juego.
// Todos miran a la izquierda. Se dibujan en una caja de 100 de alto; `ancla` es la altura del suelo (o del agua).

import { lienzo } from './escenario.mjs';

const TAU = Math.PI * 2;
const TINTA = '#2b1a0f';

/** Medidas de cada bicho en casillas: alto, ancho/alto, hacia dónde mira el dibujo y dónde apoya. */
export const BICHOS = Object.freeze({
  pez: { alto: 1.25, ancho: 1.1, mira: -1, ancla: .79 },
  saltamontes: { alto: 1.1, ancho: 1.4, mira: -1, ancla: .87 },
  caracol: { alto: 1.05, ancho: 1.3, mira: -1, ancla: .86 }
});

/** Las poses de cada bicho y cómo se dibujan. */
const POSES = {
  pez: g => pez(g, false),
  'pez-escupe': g => pez(g, true),
  saltamontes: g => saltamontes(g, 'quieto'),
  'saltamontes-agacha': g => saltamontes(g, 'agacha'),
  'saltamontes-vuela': g => saltamontes(g, 'vuela'),
  caracol: g => caracol(g),
  'caracol-concha': g => concha(g),
  'caracol-volteado': g => volteado(g)
};

/** Dibuja todas las poses a `S` píxeles por casilla. Devuelve { pose: lienzo }. */
export function pintarBichos(S) {
  const out = {};
  for (const [k, dibujar] of Object.entries(POSES)) {
    const b = BICHOS[k.split('-')[0]];
    const h = b.alto * S, w = h * b.ancho;
    const c = lienzo(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    const g = c.getContext('2d');
    const u = c.height / 100;
    g.scale(u, u);
    g.lineJoin = 'round'; g.lineCap = 'round';
    dibujar(g);
    out[k] = c;
  }
  return out;
}

// ───────────────────────── utilidades ─────────────────────────
function trazo(g, ancho = 2.4, color = TINTA) { g.lineWidth = ancho; g.strokeStyle = color; g.stroke(); }
function rellena(g, f) { g.fillStyle = f; g.fill(); }
function vertical(g, y0, y1, ...colores) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  colores.forEach((c, i) => gr.addColorStop(i / (colores.length - 1), c));
  return gr;
}
/** Pata o antena: un trazo oscuro grueso y encima el color, para que parezca contorneado. */
function pata(g, puntos, ancho, color) {
  g.beginPath(); g.moveTo(...puntos[0]);
  for (let i = 1; i < puntos.length; i++) g.lineTo(...puntos[i]);
  trazo(g, ancho + 2.6); trazo(g, ancho, color);
}
function ojo(g, x, y, r, { iris = '#3a2416', mira = -1 } = {}) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); rellena(g, '#fffbe8'); trazo(g, 1.8);
  g.beginPath(); g.arc(x + mira * r * .3, y, r * .58, 0, TAU); rellena(g, iris);
  g.beginPath(); g.arc(x + mira * r * .45, y - r * .3, r * .22, 0, TAU); rellena(g, '#fff');
}

// ───────────────────────── pez escupidor ─────────────────────────
// Asoma la mitad de arriba: lo de debajo del agua (y > 79) no se dibuja.
function pez(g, escupe) {
  g.save();
  g.beginPath(); g.rect(0, 0, 110, 79); g.clip();
  const rx = escupe ? 43 : 40;
  // Aleta de la espalda.
  g.beginPath(); g.moveTo(50, 38);
  g.lineTo(58, 12); g.lineTo(64, 26); g.lineTo(72, 14); g.lineTo(78, 30); g.lineTo(88, 22); g.lineTo(92, 42);
  g.closePath(); rellena(g, vertical(g, 12, 42, '#f08a4a', '#a8401c')); trazo(g, 2.2);
  g.strokeStyle = 'rgba(90,30,10,.55)'; g.lineWidth = 1.2;
  for (const [x, y] of [[58, 16], [72, 18], [86, 26]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, 40); g.stroke(); }
  // Cuerpo.
  g.beginPath(); g.ellipse(60, 68, rx, 35, 0, 0, TAU);
  rellena(g, vertical(g, 33, 92, '#7c8a34', '#b9a24a', '#e6d39a', '#f1e6c0')); trazo(g, 2.6);
  // Escamas.
  g.strokeStyle = 'rgba(70,58,14,.38)'; g.lineWidth = 1.3;
  for (let fila = 0; fila < 4; fila++) for (let x = 54 + (fila % 2) * 5; x < 98; x += 10) {
    const y = 46 + fila * 8;
    if (((x - 60) / rx) ** 2 + ((y - 68) / 35) ** 2 > .8) continue;
    g.beginPath(); g.arc(x, y, 5, -1.3, 1.3); g.stroke();
  }
  // Agalla y aleta del pecho.
  g.beginPath(); g.arc(56, 66, 19, 2.35, 3.95); trazo(g, 2, 'rgba(80,60,18,.8)');
  g.beginPath(); g.moveTo(68, 70); g.quadraticCurveTo(84, 60, 90, 72); g.quadraticCurveTo(80, 78, 68, 74); g.closePath();
  rellena(g, 'rgba(230,140,80,.85)'); trazo(g, 1.6);
  // Brillo de mojado.
  g.beginPath(); g.arc(62, 62, 28, -2.5, -1.45); trazo(g, 2.6, 'rgba(255,255,240,.45)');
  // Ojo con ceño.
  g.beginPath(); g.arc(34, 49, 9, 0, TAU); rellena(g, '#f4d04a'); trazo(g, 2);
  g.beginPath(); g.arc(32, 49, 5.2, 0, TAU); rellena(g, '#1a1008');
  g.beginPath(); g.arc(30, 46, 1.9, 0, TAU); rellena(g, '#fff');
  g.beginPath(); g.moveTo(23, 37); g.lineTo(44, 42); trazo(g, 3.2);
  // Boca: cerrada (morros) o abierta escupiendo.
  if (escupe) {
    g.beginPath(); g.ellipse(17, 63, 9, 10, 0, 0, TAU); rellena(g, '#cf7a5a'); trazo(g, 2.2);
    g.beginPath(); g.ellipse(16, 63, 5.5, 6.5, 0, 0, TAU); rellena(g, '#3a1a10');
    g.beginPath(); g.arc(5, 58, 4.2, 0, TAU); rellena(g, '#6b4a2a'); trazo(g, 1.4);
    g.beginPath(); g.arc(4, 56.8, 1.3, 0, TAU); rellena(g, 'rgba(255,230,190,.7)');
  } else {
    g.beginPath(); g.ellipse(19, 65, 6.5, 5.5, 0, 0, TAU); rellena(g, '#cf7a5a'); trazo(g, 2);
    g.beginPath(); g.moveTo(14, 65); g.lineTo(23, 65); trazo(g, 1.6, '#3a1a10');
  }
  // Bigotes.
  g.beginPath(); g.moveTo(17, 70); g.quadraticCurveTo(8, 72, 4, 78); trazo(g, 1.6, '#5a4a1c');
  g.beginPath(); g.moveTo(22, 71); g.quadraticCurveTo(16, 74, 14, 79); trazo(g, 1.6, '#5a4a1c');
  g.restore();
}

// ───────────────────────── saltamontes ─────────────────────────
function saltamontes(g, pose) {
  const agacha = pose === 'agacha', vuela = pose === 'vuela';
  g.save();
  // El cuerpo baja al agacharse y se inclina hacia arriba al volar.
  if (agacha) { g.translate(0, 9); g.translate(70, 60); g.rotate(-.06); g.translate(-70, -60); }
  if (vuela) { g.translate(70, 50); g.rotate(.22); g.translate(-70, -50); }
  const pataAtras = (oscura, dx) => {
    const c = oscura ? '#4b7a26' : '#8fcc4c';
    const cadera = [84 + dx, 60], rodilla = vuela ? [112 + dx, 66] : agacha ? [98 + dx, 16] : [100 + dx, 28];
    const pie = vuela ? [138 + dx, 82] : agacha ? [104 + dx, 78] : [118 + dx, 87];
    // Muslo grueso y la caña fina con pinchos.
    const [hx, hy] = cadera, [kx, ky] = rodilla, ang = Math.atan2(ky - hy, kx - hx), nx = -Math.sin(ang), ny = Math.cos(ang);
    g.beginPath();
    g.moveTo(hx + nx * 7, hy + ny * 7); g.quadraticCurveTo((hx + kx) / 2 + nx * 9, (hy + ky) / 2 + ny * 9, kx + nx * 2.5, ky + ny * 2.5);
    g.arc(kx, ky, 2.8, ang + Math.PI / 2, ang - Math.PI / 2, true);
    g.quadraticCurveTo((hx + kx) / 2 - nx * 6, (hy + ky) / 2 - ny * 6, hx - nx * 6, hy - ny * 6);
    g.closePath(); rellena(g, c); trazo(g, 2);
    if (!oscura) {
      g.strokeStyle = 'rgba(60,96,30,.7)'; g.lineWidth = 1.4;
      for (let k = .25; k < .85; k += .17) {
        const x = hx + (kx - hx) * k, y = hy + (ky - hy) * k;
        g.beginPath(); g.moveTo(x + nx * 4, y + ny * 4); g.lineTo(x + (kx - hx) * .05, y + (ky - hy) * .05); g.lineTo(x - nx * 3, y - ny * 3); g.stroke();
      }
    }
    pata(g, [rodilla, pie, [pie[0] + 8, pie[1]]], 3.2, oscura ? '#4b7a26' : '#6aa83a');
  };
  pataAtras(true, -6);
  // Alas: plegadas sobre la espalda o abiertas al saltar (con el ala de dentro rojiza).
  if (vuela) {
    g.beginPath(); g.moveTo(58, 46); g.quadraticCurveTo(70, -2, 112, 8); g.quadraticCurveTo(100, 34, 72, 48); g.closePath();
    rellena(g, 'rgba(236,120,92,.62)'); trazo(g, 1.6);
    g.beginPath(); g.moveTo(52, 46); g.quadraticCurveTo(62, 6, 96, 2); g.quadraticCurveTo(86, 30, 64, 48); g.closePath();
    rellena(g, 'rgba(226,240,196,.7)'); trazo(g, 1.6);
    g.strokeStyle = 'rgba(80,60,40,.45)'; g.lineWidth = 1;
    for (const [x, y] of [[96, 2], [104, 6], [110, 10]]) { g.beginPath(); g.moveTo(60, 46); g.quadraticCurveTo((60 + x) / 2, y + 10, x, y); g.stroke(); }
  }
  // Abdomen con anillos.
  g.beginPath(); g.moveTo(44, 50); g.bezierCurveTo(74, 42, 104, 44, 129, 56);
  g.quadraticCurveTo(132, 61, 127, 64); g.bezierCurveTo(104, 72, 74, 72, 44, 68); g.closePath();
  rellena(g, vertical(g, 44, 72, '#c2e67a', '#86c04a', '#5a922c')); trazo(g, 2.4);
  g.strokeStyle = 'rgba(46,80,22,.5)'; g.lineWidth = 1.3;
  for (let x = 62; x < 124; x += 10) { g.beginPath(); g.moveTo(x, 47 + (x - 62) * .06); g.quadraticCurveTo(x + 3, 58, x, 69 - (x - 62) * .07); g.stroke(); }
  if (!vuela) {
    g.beginPath(); g.moveTo(48, 47); g.quadraticCurveTo(92, 34, 127, 51); g.quadraticCurveTo(92, 50, 48, 53); g.closePath();
    rellena(g, vertical(g, 36, 53, 'rgba(232,244,196,.92)', 'rgba(170,206,120,.9)')); trazo(g, 1.6);
    g.strokeStyle = 'rgba(90,120,50,.5)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(54, 49); g.quadraticCurveTo(92, 40, 122, 50); g.stroke();
  }
  // Patas de delante.
  const recogidas = vuela;
  pata(g, recogidas ? [[40, 64], [50, 74], [62, 76]] : agacha ? [[38, 64], [28, 72], [24, 78]] : [[38, 64], [32, 76], [26, 87]], 2.8, '#5e9a2e');
  pata(g, recogidas ? [[50, 66], [60, 76], [72, 76]] : agacha ? [[50, 66], [54, 72], [48, 78]] : [[50, 66], [53, 77], [46, 87]], 2.8, '#6aa83a');
  // Tórax y cabeza.
  g.beginPath(); g.ellipse(44, 57, 13, 12, 0, 0, TAU); rellena(g, vertical(g, 45, 69, '#9ad458', '#5e9a2e')); trazo(g, 2.2);
  g.beginPath(); g.ellipse(46, 50, 12, 7.5, -.1, 0, TAU); rellena(g, '#7cb844'); trazo(g, 1.8);
  g.beginPath(); g.ellipse(24, 54, 13, 14.5, .15, 0, TAU); rellena(g, vertical(g, 40, 69, '#b0dc6a', '#6aa83a')); trazo(g, 2.4);
  // Antenas (hacia atrás al agacharse).
  const ant = agacha ? [[[20, 41], [14, 26], [34, 8]], [[26, 40], [30, 24], [48, 12]]] : [[[20, 41], [6, 24], [3, 6]], [[26, 40], [18, 18], [22, 3]]];
  for (const [a, b, c] of ant) { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...c); trazo(g, 3.6); trazo(g, 1.6, '#5a8a2c'); }
  // Ojo grande, ceño y mandíbulas.
  g.beginPath(); g.ellipse(19, 48, 6.5, 7.5, 0, 0, TAU); rellena(g, '#3a2416'); trazo(g, 1.6);
  g.beginPath(); g.arc(17, 45, 2.2, 0, TAU); rellena(g, '#fff');
  g.beginPath(); g.moveTo(11, 39); g.lineTo(27, 42); trazo(g, 2.6);
  g.beginPath(); g.moveTo(10, 62); g.quadraticCurveTo(14, 68, 20, 66); trazo(g, 2.2, '#7a5a2a');
  pataAtras(false, 0);
  g.restore();
}

// ───────────────────────── caracol acorazado ─────────────────────────
function cuerpoCaracol(g) {
  g.beginPath(); g.moveTo(126, 86);
  g.quadraticCurveTo(112, 74, 92, 73); g.lineTo(40, 71);
  g.bezierCurveTo(30, 70, 27, 52, 18, 50);
  g.bezierCurveTo(7, 50, 3, 62, 5, 72);
  g.quadraticCurveTo(6, 86, 20, 86); g.closePath();
  rellena(g, vertical(g, 50, 86, '#ead6a2', '#c8ae78', '#9c8256')); trazo(g, 2.4);
  // Pecas y el borde claro del pie.
  g.fillStyle = 'rgba(120,96,58,.35)';
  for (const [x, y, r] of [[96, 80, 1.6], [108, 82, 1.3], [84, 79, 1.4], [14, 60, 1.2], [22, 64, 1.1]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(22, 84); g.lineTo(118, 84); trazo(g, 2, 'rgba(255,244,214,.5)');
}
function cascara(g, cx, cy, r, { girada = false } = {}) {
  g.save(); g.translate(cx, cy); if (girada) g.rotate(Math.PI);
  const gr = g.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r);
  gr.addColorStop(0, '#f6c06a'); gr.addColorStop(.55, '#c8702c'); gr.addColorStop(1, '#7a3814');
  g.beginPath(); g.arc(0, 0, r, 0, TAU); rellena(g, gr); trazo(g, 2.6);
  // Espiral y su brillo.
  const espiral = (desp, ancho, color) => {
    g.beginPath();
    for (let a = 0; a <= 10.2; a += .15) { const rr = 2 + a * (r - 4) / 10.2 - desp; const x = Math.cos(a + 1) * rr, y = Math.sin(a + 1) * rr; if (a === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    trazo(g, ancho, color);
  };
  espiral(0, 2.6, '#5a2a10'); espiral(2, 1.2, 'rgba(255,214,150,.55)');
  // Rayas de crecimiento.
  g.strokeStyle = 'rgba(90,40,14,.35)'; g.lineWidth = 1;
  for (let a = 0; a < TAU; a += .5) { g.beginPath(); g.moveTo(Math.cos(a) * r * .55, Math.sin(a) * r * .55); g.lineTo(Math.cos(a) * r * .92, Math.sin(a) * r * .92); g.stroke(); }
  g.beginPath(); g.arc(-r * .15, -r * .1, r * .78, -2.7, -1.7); trazo(g, 3, 'rgba(255,250,230,.45)');
  g.restore();
}
function caracol(g) {
  cuerpoCaracol(g);
  // Ojos en sus antenas.
  for (const [base, punta] of [[[15, 53], [7, 26]], [[22, 52], [23, 24]]]) {
    pata(g, [base, punta], 3, '#d8c08a');
    ojo(g, punta[0], punta[1], 5);
  }
  g.beginPath(); g.moveTo(5, 70); g.lineTo(1, 74); trazo(g, 4); trazo(g, 2, '#d8c08a');
  g.beginPath(); g.arc(12, 74, 4, .3, 2.2); trazo(g, 1.8);
  g.beginPath(); g.ellipse(68, 79, 30, 4.5, 0, 0, TAU); rellena(g, 'rgba(40,20,8,.25)');
  cascara(g, 68, 47, 33);
}
function concha(g) {
  // Metido dentro: solo la concha, con dos ojitos asomando por la boca.
  g.beginPath(); g.ellipse(62, 86, 34, 4, 0, 0, TAU); rellena(g, 'rgba(40,20,8,.25)');
  cascara(g, 62, 54, 32);
  g.beginPath(); g.ellipse(36, 78, 11, 7, -.3, 0, TAU); rellena(g, '#2a1408'); trazo(g, 2);
  g.fillStyle = '#fffbe8';
  for (const x of [32, 39]) { g.beginPath(); g.arc(x, 77, 1.7, 0, TAU); g.fill(); }
}
function volteado(g) {
  // Panza arriba: la concha al revés, el pie al aire y los ojos mareados.
  cascara(g, 64, 58, 29, { girada: true });
  // El cuerpo blando, tumbado sobre la concha, con la cola al aire.
  g.beginPath(); g.moveTo(26, 42);
  g.bezierCurveTo(34, 20, 96, 12, 126, 22);
  g.quadraticCurveTo(116, 36, 96, 38);
  g.bezierCurveTo(76, 42, 50, 44, 36, 48); g.closePath();
  rellena(g, vertical(g, 14, 48, '#f6e8c2', '#e2cc98', '#b89c6a')); trazo(g, 2.4);
  g.strokeStyle = 'rgba(150,120,70,.6)'; g.lineWidth = 1.4;
  for (let x = 44; x <= 104; x += 12) { const y = 30 - Math.sin((x - 26) / 100 * Math.PI) * 9; g.beginPath(); g.arc(x, y + 6, 5.5, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  g.beginPath(); g.arc(25, 46, 12, 0, TAU); rellena(g, vertical(g, 34, 58, '#ead6a2', '#b89c6a')); trazo(g, 2.2);
  for (const [base, punta] of [[[18, 52], [6, 68]], [[27, 56], [22, 74]]]) {
    pata(g, [base, punta], 2.8, '#d8c08a');
    g.beginPath(); g.arc(...punta, 4.6, 0, TAU); rellena(g, '#fffbe8'); trazo(g, 1.6);
    g.beginPath(); for (let a = 0; a < 9; a += .4) { const rr = a * .42; g.lineTo(punta[0] + Math.cos(a) * rr, punta[1] + Math.sin(a) * rr); } trazo(g, 1.1, '#3a2416');
  }
}
