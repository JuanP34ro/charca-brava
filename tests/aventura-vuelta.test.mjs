// Pruebas de la vuelta al molino: tras la piedra cantora se vuelve al patio, la rueda cruje y canta un poco
// desafinada, el agua baja por el caz seco hasta la acequia y allí espera la Abuela Carpa; después, el epílogo.
// Sin navegador: node --test tests/*.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Aventura, SUELO, RUEDA, CANCION_RUEDA } from '../aventura/nucleo.mjs';
import { NIVELES } from '../aventura/niveles.mjs';
import { BARKS } from '../aventura/historia.mjs';

const DT = 1 / 60;
function semilla(n = 7) {
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const PIEDRA = ['disp:carpa', 'grupo:puente-arroyo', 'disp:ver-molino', 'grupo:dos-losas', 'jefe:molino', 'cofre:piedra-cantora'];
/** Partida guardada en el patio del molino. `piedra`: con la piedra cantora ya en la rueda. */
function enPatio({ piedra = true, banderas = [], entrada = 'desde-molino' } = {}) {
  const guardado = { nivel: 'orilla', entrada, banderas: piedra ? [...PIEDRA, ...banderas] : banderas, objetosClave: piedra ? ['escudo', 'piedra-cantora'] : [] };
  const av = new Aventura({ niveles: NIVELES, guardado, aleatorio: semilla() });
  return { av, inicio: av.eventos() };
}
function paso(av, mando = {}, seg = DT) {
  const ev = [];
  for (let t = 0; t < seg - 1e-9; t += DT) { av.actualizar(DT, mando); ev.push(...av.eventos()); }
  return ev;
}
const activa = av => av.ranas[av.activa];
/** Lleva a la rana activa hasta (x, y) por casillas pisables, como lo haría un jugador. */
function ir(av, x, y, { max = 25, tolera = .2 } = {}) {
  const ev = [];
  for (let t = 0; t < max; t += DT) {
    const r = activa(av);
    if (Math.hypot(x - r.x, y - r.y) < tolera) return ev;
    let ox = x, oy = y;
    const ruta = av.ruta(r.id, r.x, r.y, x, y);
    if (ruta && ruta.length > 1) { ox = ruta[0][0] + .5; oy = ruta[0][1] + .5; if (Math.hypot(ox - r.x, oy - r.y) < .3) { ox = ruta[1][0] + .5; oy = ruta[1][1] + .5; } }
    const d = Math.hypot(ox - r.x, oy - r.y) || 1;
    av.actualizar(DT, { mx: (ox - r.x) / d, my: (oy - r.y) / d });
    ev.push(...av.eventos());
  }
  assert.fail(`no llega a (${x}, ${y}): está en (${activa(av).x.toFixed(2)}, ${activa(av).y.toFixed(2)})`);
}
const esAgua = (av, c) => av.sueloEn(c.x, c.y) === SUELO.agua;

test('caz: antes de la piedra va seco, se anda por él y la rueda no gira', () => {
  const { av } = enPatio({ piedra: false });
  assert.ok(av.cauce.length >= 10, 'el caz baja de la rueda a la acequia');
  assert.deepEqual([av.cauce[0].x, av.cauce[0].y], NIVELES.orilla.cauce.desde, 'empieza bajo la rueda');
  const boca = av.cauce.at(-1);
  assert.ok(boca.sale && av.sueloEn(boca.x + boca.sale[0], boca.y + boca.sale[1]) === SUELO.agua, 'y acaba en la acequia');
  assert.ok(av.cauce.every(c => c.lleno === 0 && !esAgua(av, c)), 'seco');
  assert.equal(av.molino, null);
  assert.equal(av.final, null);
  const carpa = av.cosas.find(c => c.tipo === 'carpa');
  assert.ok(carpa && !carpa.espera && carpa.ty === 22, 'la Abuela Carpa sigue en el arroyo');
  const ev = paso(av, {}, 6);
  assert.ok(!ev.some(e => e.tipo.startsWith('rueda') || e.tipo.startsWith('agua')));
});

test('vuelta: el cofre de la piedra lleva al patio sin enemigos, sin rótulo y sin música', () => {
  const { av: molino } = enPatio({ piedra: false });
  molino.volverA({ nivel: 'orilla', entrada: 'desde-molino' });
  assert.ok(molino.eventos().some(e => e.tipo === 'salida'), 'volverA sale como por una puerta');

  const { av, inicio } = enPatio();
  const nivel = inicio.find(e => e.tipo === 'nivel');
  assert.ok(nivel.final && nivel.musica === null, 'en la vuelta solo suena la rueda');
  assert.ok(av.final && !av.final.hecho);
  assert.equal(av.enemigos.length, 0, 'ya no hay nada contra lo que pelear');
  assert.ok(!av.disparadores.some(d => d.salida), 'no se puede salir del patio hasta el final');
  const carpa = av.cosas.find(c => c.tipo === 'carpa');
  assert.deepEqual([carpa.tx, carpa.ty], NIVELES.orilla.final.carpa, 'la Abuela Carpa espera donde el caz da a la acequia');
  assert.ok(carpa.espera, 'pero no se la ve hasta que llega el agua');
  for (const r of Object.values(av.ranas)) assert.ok(!av.esCauce[av.i(Math.floor(r.x), Math.floor(r.y))], `${r.id} empieza fuera del caz`);
});

test('vuelta: la rueda cruje, canta el principio de la canción un poco desafinada y el agua baja hasta la acequia', () => {
  const { av } = enPatio();
  const ev = paso(av, {}, 12);
  const t = ev.map(e => e.tipo);
  assert.ok(t.indexOf('rueda-cruje') >= 0 && t.indexOf('rueda-cruje') < t.indexOf('rueda-nota'), 'primero cruje');
  const notas = ev.filter(e => e.tipo === 'rueda-nota');
  assert.deepEqual(notas.map(n => n.s), [-3, 2, 4, 6, 4, 2, -1, -3, -1], 'la primera frase de La Canción de la Charca');
  assert.deepEqual(notas.map(n => n.i), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  // Torcida, pero solo un pelín: la primera entra resbalando desde abajo.
  assert.ok(notas.every(n => n.desafino !== 0 && Math.abs(n.desafino) <= .35));
  assert.ok(notas[0].desliz < notas[0].desafino);
  assert.ok(notas.every(n => n.cerca >= .3 && n.cerca <= 1));
  // El agua: sale cuando la rueda ya canta, y llega a la boca del caz.
  assert.ok(t.indexOf('agua-corre') > t.indexOf('rueda-nota'));
  const llega = ev.find(e => e.tipo === 'agua-llega');
  assert.ok(llega, 'el agua llega a la acequia');
  const boca = av.cauce.at(-1);
  assert.ok(Math.hypot(llega.x - (boca.x + .5), llega.y - (boca.y + .5)) < 1);
  assert.ok(av.cauce.every(c => c.lleno === 1 && esAgua(av, c)), 'todo el caz lleva agua');
  assert.ok(av.banderas.has('agua:molino'));
  assert.ok(t.includes('guardar'), 'y se guarda');
  const carpa = av.cosas.find(c => c.tipo === 'carpa');
  assert.ok(!carpa.espera && ev.some(e => e.tipo === 'burbujas'), 'la Abuela Carpa sube con el agua');
  // La rueda sigue girando a su paso.
  assert.ok(Math.abs(av.molino.vel - RUEDA.vel) < .05);
  // Nadie habla aún: lo primero es oírla.
  assert.ok(!ev.some(e => e.tipo === 'final' || e.tipo === 'dialogo'));
});

test('vuelta: el agua no se mete bajo una rana; la rodea y espera a que salga', () => {
  const { av } = enPatio();
  // Solar (la que se lleva) se queda quieta dentro del caz; Lunar la sigue, pero por la orilla.
  const solar = av.ranas.solar, c = av.cauce.find(k => k.x === 12 && k.y === 8);
  av.activa = 'solar';
  Object.assign(solar, { x: 12.5, y: 8.5 });
  const vida = av.vida;
  const ev = paso(av, {}, 10);
  assert.equal(c.lleno, 1, 'el agua ha pasado por su casilla');
  assert.ok(c.mojando && !esAgua(av, c), 'pero no se vuelve honda con Solar dentro');
  assert.ok(!av.molino.llegado, 'y el caz no está lleno del todo');
  const lunar = av.ranas.lunar, k = av.i(Math.floor(lunar.x), Math.floor(lunar.y));
  assert.ok(!av.esCauce[k] || av.plataforma[k] >= 2, 'Lunar, que la seguía, ha salido a la orilla');
  // Aunque pase el rato, sin el agua en la acequia la Abuela Carpa no habla (no hablaría sin verse).
  assert.ok(!paso(av, {}, NIVELES.orilla.final.espera).some(e => e.tipo === 'final'));
  assert.ok(!ev.some(e => e.tipo === 'chapuzon' || e.tipo === 'herida'));
  assert.equal(av.vida, vida);
  // Solar sale por la orilla de arriba; entonces sí.
  ir(av, 12.5, 7.5);
  paso(av, {}, .3);
  assert.ok(esAgua(av, c) && av.molino.llegado);
  for (const r of Object.values(av.ranas)) assert.ok(av.pisable(r.id, Math.floor(r.x), Math.floor(r.y)), `${r.id} sigue en seco (o en la pasarela)`);
});

test('pasarela: con el caz lleno, Solar cruza el patio y llega a la acequia', () => {
  const { av } = enPatio();
  paso(av, {}, 10);
  assert.ok(av.molino.llegado);
  const r = av.ranas.solar, { zona } = NIVELES.orilla.final;
  assert.ok(av.ruta('solar', r.x, r.y, 9.5, 11.5), 'por la pasarela');
  assert.ok(av.ruta('solar', r.x, r.y, 4.5, 11.5), 'y por el lado de la rueda');
  assert.ok(zona.y < 11.5 && zona.y + zona.h > 11.5);
});

test('final: al llegar al agua con la canción acabada habla la Abuela Carpa, una sola vez', () => {
  const { av } = enPatio();
  const ultima = CANCION_RUEDA.at(-1), acaba = RUEDA.primera + ultima.en + RUEDA.fin;
  av.activa = 'solar';
  // Aunque se corra hacia la acequia, la Abuela Carpa espera a que la rueda acabe la frase.
  const ev = ir(av, 9.5, 11.4);
  assert.ok(av.molino.t < acaba, 'se llega antes de que acabe la canción');
  assert.ok(!ev.some(e => e.tipo === 'final'));
  const resto = paso(av, {}, acaba - av.molino.t + .2);
  const fin = resto.filter(e => e.tipo === 'final');
  assert.equal(fin.length, 1);
  assert.deepEqual(fin[0].lineas, NIVELES.orilla.final.dialogo);
  assert.ok(av.final.hecho);
  assert.ok(!paso(av, {}, 2).some(e => e.tipo === 'final'), 'no se repite');
  // Mientras dura la vuelta, a la Abuela Carpa no se le pregunta: ya habla ella.
  const carpa = av.cosas.find(c => c.tipo === 'carpa');
  Object.assign(activa(av), { x: carpa.tx + .5, y: carpa.ty - .4, dir: [0, 1] });
  av.buscarInteraccion();
  assert.equal(av.interaccion?.cosa === carpa && av.interaccion.accion === 'Hablar', true, 'después sí');
});

test('final: si nadie va hacia el agua, la Abuela Carpa habla igual al rato', () => {
  const { av } = enPatio();
  const ev = paso(av, {}, NIVELES.orilla.final.espera + .5);
  assert.equal(ev.filter(e => e.tipo === 'final').length, 1);
});

test('final: al volver a cargar, la vuelta se repite hasta ver el epílogo; después, la rueda ya gira y el agua corre', () => {
  // A mitad de la vuelta (sin el agua todavía): otra vez desde el principio.
  let { av } = enPatio();
  assert.ok(av.final && av.molino.arranca);
  // Con el agua y el epílogo visto: sin vuelta, la Abuela Carpa en su arroyo y la rueda a su paso.
  ({ av } = enPatio({ banderas: ['agua:molino', 'visto:epilogo'], entrada: 'inicio' }));
  assert.equal(av.final, null);
  assert.ok(av.cauce.every(c => c.lleno === 1 && esAgua(av, c)));
  assert.ok(!av.molino.arranca && av.molino.llegado);
  assert.ok(!paso(av, {}, 4).some(e => e.tipo.startsWith('rueda') || e.tipo === 'final'));
  assert.equal(av.cosas.find(c => c.tipo === 'carpa').ty, 22);
  // Una partida que acabó el capítulo antes de existir la vuelta: la rueda arranca y el agua baja, sin escena.
  ({ av } = enPatio({ banderas: ['visto:epilogo'], entrada: 'inicio' }));
  assert.equal(av.final, null);
  const ev = paso(av, {}, 10);
  assert.ok(ev.some(e => e.tipo === 'rueda-nota') && ev.some(e => e.tipo === 'agua-llega'));
  assert.ok(!ev.some(e => e.tipo === 'final'));
});

test('frases: «¿La oyes?» de Lunar y «La oigo.» de Solar, la vuelta de «¿Lo oyes?» del principio', () => {
  assert.equal(BARKS['la-oyes'].quien, 'lunar');
  assert.equal(BARKS['la-oigo'].quien, 'solar');
  assert.ok(BARKS['la-oyes'].una && BARKS['la-oigo'].una);
});
