// La acequia crecida, delante del patio del molino: una mata de juncos le tapa la salida y el agua cubre la orilla.
// Solo Lunar llega de un salto a la pasarela pegada a los juncos; al cortarlos, el agua baja y el tronco de Solar
// ya hace de puente. Nadie lo explica: lo enseña el sitio. Sin navegador: node --test tests/*.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Aventura, SUELO, CRECIDA } from '../aventura/nucleo.mjs';
import { NIVELES } from '../aventura/niveles.mjs';
import { BARKS } from '../aventura/historia.mjs';

const DT = 1 / 60;
function semilla(n = 7) {
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function nueva(guardado = null) {
  const av = new Aventura({ niveles: NIVELES, guardado, aleatorio: semilla() });
  av.enemigos = [];
  av.eventos();
  return av;
}
function paso(av, mando = {}, seg = DT) {
  const ev = [];
  for (let t = 0; t < seg - 1e-9; t += DT) { av.actualizar(DT, mando); ev.push(...av.eventos()); }
  return ev;
}
const tipos = ev => ev.map(e => e.tipo);
const activa = av => av.ranas[av.activa];
function mirar(av, dx, dy) { paso(av, { mx: dx * .3, my: dy * .3 }); paso(av, {}, .1); }
function pulsar(av, boton) { return [...paso(av, { [boton]: true }), ...paso(av, {}, .05)]; }
/** Pone a Lunar (activa) en (x, y), mirando hacia (dx, dy); Solar se queda en la orilla, esperando. */
function lunarEn(av, x, y, [dx, dy] = [0, -1]) {
  if (av.activa !== 'lunar') { av.cambiar(); av.eventos(); }
  Object.assign(activa(av), { x, y, vx: 0, vy: 0 });
  Object.assign(av.ranas.solar, { x: 6.5, y: 16.5, espera: true });
  mirar(av, dx, dy);
  return activa(av);
}
/** Lunar en la pasarela, corta la presa. Devuelve los eventos hasta que la acequia ha bajado. */
function cortarPresa(av, seg = 3.5) {
  const r = lunarEn(av, 14.5, 15.5);
  pulsar(av, 'habilidad'); paso(av, {}, .6);
  assert.deepEqual([Math.floor(r.x), Math.floor(r.y)], [14, 13], 'Lunar, en la pasarela');
  mirar(av, 0, -1);
  return [...pulsar(av, 'espada'), ...paso(av, {}, seg)];
}
const casillas = av => av.crecida.casillas;

test('crecida: la acequia está crecida; ni Lunar la salta de una vez ni el tronco cae, y solo Lunar llega a la pasarela', () => {
  const av = nueva();
  assert.equal(av.crecida.estado, 'alta');
  assert.ok(casillas(av).length >= 20, 'la crecida cubre la orilla de delante del patio');
  for (const c of casillas(av)) assert.equal(av.sueloEn(c.x, c.y), SUELO.agua);
  // Desde la orilla, mirando al patio: no hay adónde saltar (ni marca de ayuda).
  lunarEn(av, 10.5, 15.5);
  assert.equal(av.previsionSalto(), null, 'frente al camino no hay salto que valga');
  // Desde junto a los árboles, la pasarela sí: la marca de ayuda la señala.
  lunarEn(av, 14.5, 15.5);
  const p = av.previsionSalto();
  assert.deepEqual(p && [p.x, p.y], [14.5, 13.5], 'la marca de ayuda cae en la pasarela');
  // Solar no llega andando a la pasarela, ni a los juncos.
  assert.equal(av.ruta('solar', 14.5, 15.5, 14.5, 13.5), null);
  // Desde la pasarela, los juncos tapan el salto al patio.
  pulsar(av, 'habilidad'); paso(av, {}, .6);
  mirar(av, 0, -1);
  pulsar(av, 'habilidad'); paso(av, {}, .6);
  assert.equal(Math.floor(activa(av).y), 13, 'sin cortar los juncos, Lunar no pasa al patio');
  assert.equal(av.crecida.estado, 'alta', 'saltar no corta nada');
});

test('crecida: al cortar los juncos el agua se va por la salida, la orilla asoma de lejos a cerca y queda en arena', () => {
  const av = nueva();
  const objetos = av.objetos.length;
  const r = lunarEn(av, 14.5, 15.5);
  pulsar(av, 'habilidad'); paso(av, {}, .6);
  mirar(av, 0, -1);
  const corte = pulsar(av, 'espada');
  const presa = corte.find(e => e.tipo === 'presa');
  assert.ok(presa, 'la presa cede');
  assert.ok(corte.some(e => e.tipo === 'corte' && e.presa), 'con su corte de juncos');
  assert.deepEqual([presa.x, presa.y], [14.5, 12.5]);
  assert.equal(av.objetos.length, objetos, 'la presa no suelta nada (caería al agua)');
  // Primero, un momento de nada; luego asoma lo más lejos de la acequia (la fila de abajo).
  paso(av, {}, CRECIDA.espera + .5);
  const abajo = casillas(av).filter(c => c.y === 14), arriba = casillas(av).filter(c => c.y === 13);
  assert.ok(abajo.every(c => c.seco > 0) && arriba.every(c => c.seco === 0), 'baja de lejos a cerca');
  assert.ok(casillas(av).every(c => c.dy === -1), 'el agua se retira hacia la acequia');
  const ev = paso(av, {}, 3);
  assert.equal(ev.filter(e => e.tipo === 'crecida-baja').length, 1, 'baja una vez');
  assert.ok(tipos(ev).includes('guardar'));
  assert.equal(av.crecida.estado, 'baja');
  assert.ok(av.banderas.has('agua:acequia'));
  for (const c of casillas(av)) assert.equal(av.sueloEn(c.x, c.y), SUELO.arena, `(${c.x}, ${c.y}) en arena`);
  // La acequia de siempre sigue ahí, estrecha: Solar ya llega andando a la pasarela, pero no al patio.
  assert.equal(av.sueloEn(10, 12), SUELO.agua);
  assert.ok(av.ruta('solar', 10.5, 15.5, 14.5, 13.5), 'Solar anda por la orilla');
  assert.equal(av.ruta('solar', 10.5, 15.5, 10.5, 11.5), null, 'pero sin el tronco no cruza');
  // Lunar, desde la pasarela, ya salta al patio.
  mirar(av, 0, -1);
  pulsar(av, 'habilidad'); paso(av, {}, .6);
  assert.equal(Math.floor(r.y), 11, 'Lunar pasa al patio');
});

test('crecida: el tronco no cae mientras está alta y, al bajar, Solar lo lleva hasta la acequia', () => {
  const av = nueva();
  if (av.activa !== 'solar') { av.cambiar(); av.eventos(); }
  const tronco = av.cosas.find(c => c.tipo === 'tronco' && c.casa[0] === 10 && c.casa[1] === 15);
  assert.ok(tronco, 'el tronco de Solar espera en la orilla');
  assert.equal(tronco.sinMeta, false, 'cuenta como pieza útil desde el principio');
  Object.assign(activa(av), { x: 10.5, y: 16.6, vx: 0, vy: 0 });
  Object.assign(av.ranas.lunar, { x: 4.5, y: 16.5, espera: true });
  const ev = paso(av, { mx: 0, my: -1 }, 1.5);
  assert.equal(tronco.ty, 15, 'no entra en la crecida');
  assert.ok(ev.some(e => e.tipo === 'aviso' && e.clave === 'agua-ancha'), 'y se dice por qué');
  av.cosas.find(c => c.presa).vivo = false; av.recalcular();
  paso(av, {}, 3.5);
  assert.equal(av.crecida.estado, 'baja');
  for (let t = 0; t < 5 && av.plataforma[av.i(10, 12)] !== 3; t += DT) paso(av, { mx: 0, my: -1 });
  assert.equal(av.plataforma[av.i(10, 12)], 3, 'el tronco flota en la acequia estrecha');
});

test('crecida: al volver, la acequia sigue baja y la presa cortada; en partidas de antes, también', () => {
  const av = nueva();
  cortarPresa(av);
  const otra = nueva(av.guardado());
  assert.equal(otra.crecida.estado, 'baja');
  assert.equal(otra.cosas.find(c => c.presa).vivo, false, 'los juncos de la presa no vuelven a crecer');
  for (const c of casillas(otra)) assert.equal(otra.sueloEn(c.x, c.y), SUELO.arena);
  // Partidas de antes de la crecida que ya habían llegado al patio.
  const vieja = nueva({ nivel: 'orilla', entrada: 'desde-molino', banderas: ['disp:ver-molino'] });
  assert.equal(vieja.crecida.estado, 'baja');
  assert.ok(vieja.pisable('solar', 10, 13));
  // Y en la vuelta al patio, tras la piedra cantora, la Abuela Carpa sigue en la acequia de siempre.
  const vuelta = nueva({ nivel: 'orilla', entrada: 'desde-molino', banderas: ['disp:ver-molino', 'cofre:piedra-cantora', 'jefe:molino'], objetosClave: ['piedra-cantora'] });
  const carpa = vuelta.cosas.find(c => c.tipo === 'carpa');
  assert.equal(vuelta.sueloEn(carpa.tx, carpa.ty), SUELO.agua);
});

test('crecida: el sitio lo enseña; lo que se dice no lo explica, y cada una dice lo suyo', () => {
  const ver = NIVELES.orilla.disparadores.find(d => d.bandera === 'ver-acequia');
  assert.ok(ver.y >= 15, 'se habla desde la orilla, viendo el agua y el patio');
  assert.deepEqual(ver.dialogo.map(l => l.quien), ['lunar', 'solar']);
  for (const l of ver.dialogo) assert.doesNotMatch(l.texto, /cort|junco|pasarela|salta a|tronco/i, `no dice qué hacer: «${l.texto}»`);
  assert.equal(BARKS['se-va'].quien, 'lunar'); assert.equal(BARKS['me-toca'].quien, 'solar');
  for (const id of ['se-va', 'me-toca']) {
    assert.ok(BARKS[id].una, `${id}: una vez`);
    for (const t of BARKS[id].textos) assert.ok(t.length <= 30, `${id}: «${t}» es corto`);
  }
  // La Abuela Carpa, si se vuelve a preguntarle, sí lo dice (a su manera): la pista de los juncos va antes que la del tronco.
  const segun = NIVELES.orilla.leyenda.A.cosa.segun.map(s => s.falta);
  assert.ok(segun.indexOf('agua:acequia') >= 0 && segun.indexOf('agua:acequia') < segun.indexOf('disp:ver-molino'));
});
