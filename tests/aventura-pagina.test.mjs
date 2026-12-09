// La página de la aventura vista desde arriba: que todo lo que pide exista en disco.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IMAGENES, PINTADOS } from '../aventura/pintor.mjs';
import { NIVELES } from '../aventura/niveles.mjs';

const carpeta = new URL('../aventura/', import.meta.url);
const existe = ruta => fs.existsSync(new URL(ruta, carpeta));

test('index.html carga el juego y su estilo', () => {
  const html = fs.readFileSync(new URL("index.html", carpeta), 'utf8');
  assert.match(html, /<script type="module" src="juego\.mjs\?v=[\w-]+"><\/script>/);
  assert.match(html, /href="estilo\.css\?v=[\w-]+"/);
  for (const id of ['mundo', 'zona-palanca', 'b-espada', 'b-habilidad', 'b-cambiar', 'dialogo', 'portada', 'menu', 'derrota', 'fin']) {
    assert.match(html, new RegExp(`id="${id}"`), `falta #${id}`);
  }
});

test('de momento la Parte 2 está oculta: el clásico no la enlaza y los buscadores no la indexan', () => {
  // Para enseñarla: deshacer el commit «Parte 2 oculta de momento» y cambiar esta prueba (README, «Parte 2»).
  const clasico = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(clasico, /aventura\//, 'el clásico enlaza la aventura');
  const html = fs.readFileSync(new URL('index.html', carpeta), 'utf8');
  assert.match(html, /<meta name="robots" content="noindex">/);
});

test('todos los dibujos que usa el pintor están en aventura/', () => {
  for (const [k, ruta] of Object.entries(IMAGENES)) assert.ok(existe(ruta), `${k}: falta ${ruta}`);
  for (const r of ['a/solar.webp', 'a/lunar.webp', 'a/avispa.webp']) assert.ok(existe(r), `falta ${r}`);
});

test('los dibujos de Aventura Pro existen y su ancla cae dentro del dibujo', () => {
  assert.equal(Object.keys(PINTADOS).length, 58);
  for (const [k, [ruta, lado, ax, ay]] of Object.entries(PINTADOS)) {
    assert.ok(existe(ruta), `${k}: falta ${ruta}`);
    assert.ok(lado > .5 && lado < 8, `${k}: tamaño raro (${lado} casillas)`);
    assert.ok(ax > 0 && ax < 1 && ay > 0 && ay < 1, `${k}: el ancla (${ax}, ${ay}) se sale del dibujo`);
  }
});

test('la puerta del molino pintado da al camino que entra en la mazmorra', () => {
  const orilla = NIVELES.orilla, y = orilla.mapa.findIndex(f => f.includes('X'));
  const x = orilla.mapa[y].indexOf('X'), molino = orilla.leyenda.X.cosa;
  const puerta = x + molino.puerta, umbral = y + molino.h;
  const salida = orilla.disparadores.find(z => z.salida?.nivel === 'molino');
  assert.ok(puerta > salida.x && puerta < salida.x + salida.w, 'la puerta cae encima de la salida');
  assert.equal(umbral, salida.y, 'y el umbral está donde empieza la salida');
  for (const dx of [-.5, .4]) assert.notEqual(orilla.mapa[umbral][Math.floor(puerta + dx)], 'T', 'delante de la puerta no hay árboles');
});

test('cada nivel tiene su música, y también el jefe', () => {
  const pistas = new Set(Object.values(NIVELES).map(n => n.musica));
  pistas.add('jefe');
  for (const p of pistas) assert.ok(existe(`audio/${p}.m4a`), `falta la pista ${p}`);
});
