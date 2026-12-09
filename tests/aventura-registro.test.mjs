// Pruebas del registro de pruebas (aventura/registro.mjs): solo local, acotado y legible.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Registro, CLAVE_REGISTRO, resumir } from '../aventura/registro.mjs';
import { Aventura } from '../aventura/nucleo.mjs';
import { NIVELES } from '../aventura/niveles.mjs';

function almacen() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m };
}

test('registro: guarda en este dispositivo, apunta sucesos y los resume en claro', () => {
  const a = almacen();
  const reg = new Registro({ almacen: a, hoy: () => '2026-12-09' });
  reg.empezar({ version: 'pro-14', pantalla: '390×844', partida: 'nueva' });
  reg.pasar(65, 'orilla/inicio'); reg.pasar(30, 'molino/inicio');
  reg.apuntar('herida', { sitio: 'molino/inicio', x: 8.27, y: 20.6, causa: 'aguijon' });
  reg.apuntar('herida', { sitio: 'molino/inicio', x: 9, y: 20, causa: 'aguijon' });
  reg.apuntar('derrota', { sitio: 'molino/inicio', x: 9.5, y: 20.5, causa: 'aguijon' });
  reg.apuntar('quieto', { sitio: 'orilla/inicio', x: 5.5, y: 23.5 });
  reg.apuntar('atasco', { sitio: 'molino/inicio', x: 8.5, y: 17.5, cosa: 'bloque' });
  reg.contar('perdida-habilidad', 3);
  reg.hito('grupo:puente-arroyo', 'orilla/inicio'); reg.hito('consejo:equipo', 'orilla/inicio'); reg.hito('frase:dejamelo', 'orilla/inicio');
  reg.usar(new Set(['táctil']));
  reg.guardar();
  const guardado = JSON.parse(a.getItem(CLAVE_REGISTRO));
  assert.equal(guardado.sesiones.length, 1);
  const txt = reg.texto();
  for (const trozo of ['nada se ha enviado', 'Jugado: 1:35', 'orilla/inicio 1:05', 'Caídas: 1', 'Heridas: 2 — molino/inicio (aguijon) ×2',
    'Quieto sin avanzar', '(5,23)', 'bloque molino/inicio (8,17)', 'habilidad 3', 'grupo:puente-arroyo', 'táctil', 'versión pro-14'])
    assert.ok(txt.includes(trozo), `el resumen dice «${trozo}»`);
  assert.ok(!txt.includes('consejo:equipo') && !txt.includes('frase:'), 'los consejos leídos y las frases no cuentan como avance');
  // Se lee igual al volver a abrir el juego.
  assert.equal(new Registro({ almacen: a }).texto().split('--- datos ---')[0], txt.split('--- datos ---')[0]);
  reg.borrar();
  assert.equal(a.getItem(CLAVE_REGISTRO), null, 'borrar lo quita del dispositivo');
  assert.ok(resumir(reg.datos).includes('Aún no hay nada'));
});

test('registro: acotado (pocas sesiones, eventos limitados) y a prueba de datos rotos', () => {
  const a = almacen();
  a.setItem(CLAVE_REGISTRO, '{roto');
  const reg = new Registro({ almacen: a });
  assert.equal(reg.datos.sesiones.length, 0);
  for (let i = 0; i < 9; i++) reg.empezar();
  assert.equal(reg.datos.sesiones.length, 6);
  for (let i = 0; i < 1000; i++) reg.apuntar('herida', { sitio: 'x' });
  assert.equal(reg.sesion.eventos.length, 400);
  assert.equal(reg.sesion.cuentas.herida, 1000, 'las cuentas siguen aunque no se guarde cada suceso');
  // Sin almacén (modo privado) no falla.
  const sin = new Registro({ almacen: null });
  sin.empezar(); sin.apuntar('herida'); sin.guardar();
});

test('registro: no tiene forma de enviar nada (sin red en el módulo ni en el juego)', () => {
  for (const f of ['registro.mjs', 'juego.mjs']) {
    const src = readFileSync(new URL(`../aventura/${f}`, import.meta.url), 'utf8');
    for (const red of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource'])
      assert.ok(!src.includes(red), `${f} no usa ${red}`);
  }
});

test('registro: el núcleo avisa de las pulsaciones que caducan sin hacerse', () => {
  const av = new Aventura({ niveles: NIVELES, guardado: { nivel: 'orilla', entrada: 'inicio', activa: 'solar' } });
  av.enemigos = []; av.eventos();
  if (av.activa !== 'solar') { av.cambiar(); av.eventos(); }
  av.objetosClave.add('escudo');
  const ev = [];
  // Solar con el escudo levantado no puede dar un tajo: la pulsación caduca.
  for (let i = 0; i < 30; i++) { av.actualizar(1 / 60, { escudo: true, espada: i === 0 }); ev.push(...av.eventos()); }
  assert.ok(ev.some(e => e.tipo === 'perdida' && e.boton === 'espada'));
  assert.ok(!ev.some(e => e.tipo === 'espada'));
});
