// Charca Brava · Aventura — el juego: bucle, cámara, HUD, diálogos, menús y guardado.
import { Aventura } from './nucleo.mjs';
import { NIVELES } from './niveles.mjs';
import { Pintor, dibujarObjeto } from './pintor.mjs';
import { Efectos } from './fx.mjs';
import { Controles } from './controles.mjs';
import { Sonido } from './sonido.mjs';
import { Cine } from './cine.mjs';
import { PROLOGO, EPILOGO, PORTADA, FINAL, CONSEJOS, BARKS, consejosNuevos, cuaderno, alCaer } from './historia.mjs';
import { ritmo, duracionFrase, textoPlano } from './dialogo.mjs';
import { bustoDe, caraDe, colocar, voltear } from './retratos.mjs';
import { Registro } from './registro.mjs';

const CLAVE = 'charca-aventura-pro:v1';
/** Versión de los archivos (la del ?v= con que se carga este módulo), para saber qué se probó. */
const VERSION = new URL(import.meta.url).searchParams.get('v') ?? 'local';
// Registro de pruebas: solo en este dispositivo; se copia o comparte a mano desde el menú de pausa.
const registro = new Registro();
const $ = s => document.querySelector(s);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

const juegoEl = $('#juego');
const pintor = new Pintor($('#mundo'));
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fx = new Efectos({ reducido });
const sonido = new Sonido({ base: './audio/' });
const cine = new Cine($('#cine'), { reducido });

// Retratos del diálogo. Una línea con «cara» usa el de esa cara (la Avispa, arrepentida, al rendirse).
const RETRATO = {
  solar: 'a/solar.webp', lunar: 'a/lunar.webp', avispa: 'a/avispa.webp', 'avispa-arrepentida': 'img/retrato-avispa-arrepentida.webp',
  carpa: 'img/retrato-carpa.webp', pecas: 'img/retrato-pecas.webp', bruma: 'img/retrato-bruma.webp'
};
const NOMBRE = { solar: 'Solar', lunar: 'Lunar', avispa: 'La Avispa', renacuajo: 'Renacuajo', pecas: 'Pecas', bruma: 'Bruma', cartel: 'Cartel', tesoro: '¡Tesoro!', carpa: 'Abuela Carpa' };

let av = null;
let estado = 'cargando';
let cam = { x: 0, y: 0 };
let t = 0, ultimo = performance.now(), tiempoJugado = 0;
let cola = [], linea = null, dialogoEn = 0, finalPendiente = false;
// Tras la piedra cantora: adónde se vuelve (el patio del molino) y cuándo; y cuándo empieza el epílogo.
let vueltaPendiente = null, vueltaEn = 0, epilogoEn = 0;
let movido = false;

const controles = new Controles({
  zona: $('#zona-palanca'), palanca: $('#palanca'),
  botones: { espada: $('#b-espada'), habilidad: $('#b-habilidad'), cambiar: $('#b-cambiar') },
  alPulsar: b => {
    sonido.despertar();
    if (estado === 'dialogo' && b === 'espada') avanzarDialogo();
    if (estado === 'prologo' && b === 'espada') tocarRotulo();
    if (estado === 'titulo' && b === 'espada') acabarTitulo();
    if (b === 'pausa') { if (estado === 'jugando') abrirMenu(); else if (estado === 'pausa') cerrarMenu(); }
  },
  alConectarMando: () => { if (av && estado !== 'portada') avisar('Mando conectado: A espada (mantén para el remolino), B habilidad, Y cambiar, Start pausa.', 'mando'); }
});

// ───────────────────────── guardado ─────────────────────────
function leerGuardado() {
  try { const g = JSON.parse(localStorage.getItem(CLAVE)); return g && g.v === 1 && NIVELES[g.nivel] ? g : null; } catch { return null; }
}
function guardar() {
  if (!av || estado === 'portada') return;
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...av.guardado(), tiempo: Math.round(tiempoJugado) })); } catch { /* modo privado */ }
}

// ───────────────────────── arranque ─────────────────────────
function medir() {
  const r = juegoEl.getBoundingClientRect(); // con la página ampliada, #juego está encogido (zoomPagina)
  pintor.medir(r.width * zoomPagina, r.height * zoomPagina, devicePixelRatio || 1);
}
addEventListener('resize', medir);
addEventListener('orientationchange', () => setTimeout(medir, 200));

// Zoom del navegador. Safari deja ampliar la página aunque el viewport no quiera (accesibilidad) y la ampliación se
// queda al volver a jugar: los botones de acción acaban fuera de la pantalla. Se corta el pellizco (gesture* es solo de
// Safari; en las pantallas de menú lo corta también estilo.css) y, si aun así la página queda ampliada, #juego se
// encoge y se pone justo sobre lo que se ve: el juego entero, botones incluidos, sigue a la vista y del mismo tamaño.
for (const tipo of ['gesturestart', 'gesturechange']) document.addEventListener(tipo, e => e.preventDefault(), { passive: false });
let zoomPagina = 1;
function seguirZoom() {
  const v = globalThis.visualViewport;
  const s = v && v.scale > 1.01 ? v.scale : 1;
  if (s === 1 && zoomPagina === 1) return;
  zoomPagina = s;
  if (s === 1) { juegoEl.style.transform = ''; return; }
  // Un punto de la página a escala 1 (p) se ve donde caería con la vista sin ampliar: v.page + p / s.
  const L = juegoEl.offsetLeft, T = juegoEl.offsetTop;
  juegoEl.style.transform = `translate(${v.pageLeft + L / s - L}px, ${v.pageTop + T / s - T}px) scale(${1 / s})`;
}
globalThis.visualViewport?.addEventListener('resize', seguirZoom);
globalThis.visualViewport?.addEventListener('scroll', seguirZoom);
seguirZoom();

async function iniciar() {
  medir();
  verLamina(PORTADA);
  cine.precargar(PROLOGO);
  try { await pintor.cargar(); } catch {
    $('#cargando').textContent = 'No se pudieron cargar los dibujos. Recarga la página.';
    return;
  }
  medir();
  const g = leerGuardado();
  av = new Aventura({ niveles: NIVELES, guardado: g });
  av.eventos();
  colocarCamara();
  estado = 'portada';
  $('#cargando').hidden = true;
  const jugar = $('#b-jugar');
  jugar.disabled = false;
  if (g) { jugar.textContent = 'Continuar'; $('#b-nueva').hidden = false; tiempoJugado = g.tiempo ?? 0; }
  requestAnimationFrame(bucle);
}

function empezar(guardado) {
  sonido.despertar();
  av = new Aventura({ niveles: NIVELES, guardado });
  registro.empezar({ version: VERSION, pantalla: `${innerWidth}×${innerHeight}`, partida: guardado ? 'continuando' : 'nueva' });
  banderasVistas = new Set(av.banderas); quieto = null;
  tiempoJugado = guardado?.tiempo ?? 0;
  cola = []; linea = null; finalPendiente = false; vueltaPendiente = null; vueltaEn = 0; epilogoEn = 0;
  ocultarFrases(); frasesPelea.clear(); focoCharla = null; juegoEl.classList.remove('charla');
  pintor.arrepentida = null; pintor.carpaHabla = false;
  $('#portada').hidden = true;
  juegoEl.classList.remove('en-portada');
  if (!movido) juegoEl.classList.add('pista-palanca');
  colocarCamara();
  // Partida nueva: primero el prólogo y el título del capítulo. Lo que pasa al entrar (la música, el diálogo) espera.
  if (!av.banderas.has('visto:prologo')) {
    av.banderas.add('visto:prologo');
    verCine(PROLOGO, 'prologo', () => {
      quitarLamina();
      tituloCapitulo(() => { estado = 'jugando'; sinTituloZona = true; procesar(av.eventos()); });
    });
    return;
  }
  quitarLamina();
  estado = 'jugando';
  procesar(av.eventos());
}

$('#b-jugar').addEventListener('click', () => empezar(leerGuardado()));
$('#b-nueva').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Se borra la partida'; setTimeout(() => { delete b.dataset.seguro; b.textContent = 'Empezar de nuevo'; }, 3500); return; }
  try { localStorage.removeItem(CLAVE); } catch { /* nada */ }
  empezar(null);
});

// ───────────────────────── bucle ─────────────────────────
function bucle(ahora) {
  requestAnimationFrame(bucle);
  let dt = Math.min(.05, Math.max(0, (ahora - ultimo) / 1000));
  ultimo = ahora;
  if (document.hidden || !av) return;
  t += dt;
  if (fx.camaraLenta > 0) dt *= .35;
  const mando = controles.leer();
  if (estado === 'jugando') {
    if (!movido && Math.hypot(mando.mx, mando.my) > .3) { movido = true; juegoEl.classList.remove('pista-palanca'); }
    av.actualizar(dt, mando);
    tiempoJugado += dt;
    procesar(av.eventos());
    vigilarRegistro(dt);
    if (vueltaEn && t >= vueltaEn && !cola.length && !linea) { const v = vueltaPendiente; vueltaEn = 0; vueltaPendiente = null; av.volverA(v); procesar(av.eventos()); }
    if (epilogoEn && t >= epilogoEn && !cola.length && !linea) { epilogoEn = 0; finCapitulo(); return; }
    if (cola.length && !linea && t >= dialogoEn) abrirDialogo();
    // Los consejos esperan a que acabe la pelea, a que la Avispa arrepentida se vaya y a que acabe el tesoro,
    // para no taparlos.
    else if (!cola.length && !linea && estado === 'jugando' && !juegoEl.classList.contains('jefe') && !pintor.arrepentida && !av.trofeo && !(av.final && !av.final.hecho)) apuntarConsejos();
  } else if (estado === 'portada') {
    // De fondo, la orilla respira (las ranas quietas).
    av.actualizar(dt, {}); av.eventos();
  }
  fx.actualizar(dt);
  moverCamara(dt);
  pintor.iris = irisAhora();
  pintor.ayudas = estado === 'jugando';
  if (!cine.encendido) { pintor.dibujar(av, cam, t, fx); moverFrases(); }
  hud();
  if (linea) escribir(dt);
}

// ───────────────────────── registro de pruebas ─────────────────────────
let banderasVistas = new Set(), quieto = null, registroReloj = 0;
const sitioAhora = () => av.nivelId + '/' + av.checkpoint;
/** Tiempo por sitio, avance (banderas nuevas) y quietud larga (señal de no saber qué hacer). */
function vigilarRegistro(dt) {
  const sitio = sitioAhora();
  registro.pasar(dt, sitio);
  if (av.banderas.size !== banderasVistas.size) for (const b of av.banderas) if (!banderasVistas.has(b)) { banderasVistas.add(b); registro.hito(b, sitio); }
  const r = av.ranas[av.activa];
  if (!quieto || quieto.nivel !== av.nivelId || Math.hypot(r.x - quieto.x, r.y - quieto.y) > 1.5) quieto = { x: r.x, y: r.y, t: 0, nivel: av.nivelId };
  else if ((quieto.t += dt) >= 25) { registro.apuntar('quieto', { sitio, x: r.x, y: r.y }); quieto.t = -Infinity; }
  registroReloj += dt;
  if (registroReloj > 5) { registroReloj = 0; registro.usar(controles.uso); registro.guardar(); }
}
addEventListener('pagehide', () => { registro.usar(controles.uso); registro.guardar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { registro.usar(controles.uso); registro.guardar(); } });

function apuntarSuceso(e) {
  switch (e.tipo) {
    case 'herida': registro.apuntar('herida', { sitio: sitioAhora(), x: e.x, y: e.y, causa: e.causa, rana: e.rana }); break;
    case 'derrota': { const r = av.ranas[av.activa]; registro.apuntar('derrota', { sitio: sitioAhora(), x: r.x, y: r.y, causa: e.causa }); registro.guardar(); break; }
    case 'atasco': registro.apuntar('atasco', { sitio: sitioAhora(), x: e.de?.[0], y: e.de?.[1], cosa: e.cosa }); break;
    case 'perdida': registro.contar('perdida-' + e.boton); break;
    default: break;
  }
}

function procesar(eventos) {
  for (const e of eventos) {
    fx.evento(e, av);
    sonido.evento(e);
    apuntarSuceso(e);
    switch (e.tipo) {
      case 'nivel': {
        // En la vuelta al patio no hay rótulo ni música: solo la rueda.
        if (sinTituloZona) sinTituloZona = false;
        else if (!e.final) mostrarZona(e.nombre, av.nivel.oscuro ? 'MAZMORRA' : 'CAPÍTULO I');
        sonido.musica(e.musica);
        // Y la Avispa, ya sin miedo, bebe del canal como todas (no se va volando).
        const a = e.final && av.nivel.final?.avispa;
        pintor.arrepentida = a ? { nivel: e.id, x: a[0], y: a[1], mira: -1, bebe: true } : pintor.arrepentida?.nivel === e.id ? pintor.arrepentida : null;
        colocarCamara();
        break;
      }
      case 'dialogo': cola.push(...e.lineas); break;
      case 'aviso': avisar(e.texto, e.clave); break;
      case 'sin-camino': {
        const quien = e.rana === 'solar' ? 'Solar' : 'Lunar';
        avisar(`${quien} se ha quedado atrás: por aquí no puede pasar. Busca otro camino.`, 'sin-camino');
        const b = $('#b-cambiar'); b.classList.remove('aviso'); void b.offsetWidth; b.classList.add('aviso');
        break;
      }
      case 'cofre':
        taparConsejo(); // el tesoro se ve encima de la rana, donde sale el consejo
        cola.push({ quien: 'tesoro', texto: e.texto ?? '¡Un tesoro!', objeto: e.objeto });
        if (e.despues) cola.push(...e.despues);
        dialogoEn = t + .75;
        if (e.vuelta) vueltaPendiente = e.vuelta;
        break;
      case 'final':
        // La Abuela Carpa, donde el caz da a la acequia. Después, el epílogo.
        taparConsejo();
        cola.push(...e.lineas);
        dialogoEn = t + .3;
        finalPendiente = true;
        break;
      case 'guardar': case 'rescate': guardar(); break;
      case 'salida': salir(); break;
      case 'jefe-aparece':
        taparConsejo();
        juegoEl.classList.add('jefe');
        $('#jefe-nombre').textContent = e.nombre;
        $('#jefe-barra').hidden = false;
        mostrarZona(e.nombre, 'JEFE');
        sonido.musica('jefe');
        break;
      case 'jefe-fin': {
        // La Avispa se queda, arrepentida, junto al corazón que suelta (del lado contrario a la rana).
        const r = av.ranas[av.activa], lado = r && r.x > e.x ? -1 : 1;
        if (e.x !== undefined) pintor.arrepentida = { nivel: av.nivelId, x: e.x + lado * .9, y: e.y, mira: lado };
        juegoEl.classList.remove('jefe');
        $('#jefe-barra').hidden = true;
        sonido.musica(av.nivel.musica);
        guardar();
        break;
      }
      case 'derrota': {
        estado = 'cayendo';
        sonido.musica(null);
        const sitio = av.nivelId + ':' + av.checkpoint;
        intentos.set(sitio, (intentos.get(sitio) ?? 0) + 1);
        const n = intentos.get(sitio);
        setTimeout(() => { estado = 'derrota'; pantallaCaer(e.causa, n); $('#derrota').hidden = false; soltar(); }, 1100);
        break;
      }
      case 'cambio': cambioBotones(); break;
      default: break;
    }
    frasesDe(e);
  }
}

// Al cambiar de zona, un círculo se cierra sobre la rana y se abre en la zona nueva
// (con «reducir movimiento», un fundido a negro).
const IRIS_CIERRA = .42, IRIS_ABRE = .5;
let iris = null;
function salir() {
  estado = 'fundido';
  soltar();
  if (fx.reducido) $('#fundido').classList.add('negro');
  else iris = { t0: t, dur: IRIS_CIERRA, cierra: true };
  setTimeout(() => {
    av.irA();
    estado = 'jugando';
    procesar(av.eventos());
    guardar();
    $('#fundido').classList.remove('negro');
    if (!fx.reducido) iris = { t0: t, dur: IRIS_ABRE, cierra: false };
  }, fx.reducido ? 380 : IRIS_CIERRA * 1000 + 60);
}
function irisAhora() {
  if (!iris) return null;
  const k = Math.min(1, (t - iris.t0) / iris.dur);
  if (!iris.cierra && k >= 1) { iris = null; return null; }
  const e = k * k * (3 - 2 * k);
  return { abierto: iris.cierra ? 1 - e : e, rana: av.ranas[av.activa] };
}

// ───────────────────────── cámara ─────────────────────────
function objetivoCamara() {
  const r = av.ranas[av.activa];
  let x = r.x + r.vx * .3, y = r.y - .35 + r.vy * .3;
  const j = av.enemigos.find(e => e.tipo === 'jefe' && e.estado !== 'dormido' && !e.muerto);
  if (j) { x = x * .62 + j.x * .38; y = y * .62 + (j.y - 1) * .38; }
  // En la vuelta al patio, mientras la rueda arranca y canta, la cámara la deja ver (la rana sigue en pantalla).
  const rueda = av.nivel.cauce?.rueda;
  if (av.final && !av.final.hecho && rueda && av.cantando()) { x = x * .6 + rueda[0] * .4; y = y * .6 + (rueda[1] + 1.5) * .4; }
  // Miradores: en algunos sitios la cámara sube un poco para enseñar adónde se va (el molino tras la acequia).
  if (!av.final) for (const m of av.nivel.miradores ?? []) {
    if (r.x < m.x || r.x > m.x + m.w || r.y < m.y || r.y > m.y + m.h) continue;
    const k = m.peso * clamp((m.y + m.h - r.y) / m.rampa, 0, 1) * clamp((r.y - m.y) / 1.5, 0, 1);
    x = x * (1 - k) + m.mira[0] * k; y = y * (1 - k) + m.mira[1] * k;
  }
  // Mientras baja la acequia crecida, la cámara deja ver la orilla que asoma (la rana sigue en pantalla).
  const C = av.crecida;
  if (C && (C.estado === 'bajando' || av.tiempo - (C.hasta ?? -99) < 1.2)) {
    const cx = C.casillas.reduce((a, c) => a + c.x + .5, 0) / C.casillas.length;
    x = x * .65 + cx * .35;
  }
  // Mientras se habla, la cámara se acerca a quien habla (entre ella y la rana) y lo sube un poco sobre la caja.
  if (estado === 'dialogo' && focoCharla) {
    x = x * .45 + focoCharla[0] * .55; y = y * .45 + focoCharla[1] * .55 + pintor.vistaH * .12;
  }
  const vw = pintor.vistaW, vh = pintor.vistaH;
  x = av.ancho <= vw ? av.ancho / 2 : clamp(x, vw / 2, av.ancho - vw / 2);
  y = av.alto <= vh ? av.alto / 2 : clamp(y, vh / 2 - .6, av.alto - vh / 2 + 1.2);
  return [x, y];
}
function colocarCamara() { [cam.x, cam.y] = objetivoCamara(); }
function moverCamara(dt) {
  const [x, y] = objetivoCamara();
  const k = 1 - Math.exp(-dt * 5.5);
  cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k;
}

// ───────────────────────── HUD ─────────────────────────
const corazon = lleno => `<svg viewBox="0 0 24 22"><defs><clipPath id="m${lleno}"><rect width="${lleno === 1 ? 12 : 24}" height="22"/></clipPath></defs><path d="M12 20C4 14 1 10 1 6.5 1 3.5 3.4 1.3 6.3 1.3c2.2 0 4 1.2 5.7 3.3 1.7-2.1 3.5-3.3 5.7-3.3 2.9 0 5.3 2.2 5.3 5.2 0 3.5-3 7.5-11 13.5z" fill="#2a1a16" stroke="#000" stroke-opacity=".5"/>${lleno ? `<path clip-path="url(#m${lleno})" d="M12 20C4 14 1 10 1 6.5 1 3.5 3.4 1.3 6.3 1.3c2.2 0 4 1.2 5.7 3.3 1.7-2.1 3.5-3.3 5.7-3.3 2.9 0 5.3 2.2 5.3 5.2 0 3.5-3 7.5-11 13.5z" fill="#e8344a"/><ellipse cx="7" cy="6" rx="2.2" ry="1.4" fill="#fff" opacity=".6" clip-path="url(#m${lleno})"/>` : ''}</svg>`;
let hudPrevio = {};
function hud() {
  const h = hudPrevio;
  const vida = av.vida + '/' + av.vidaMax;
  if (h.vida !== vida) {
    let html = '';
    for (let i = 0; i < av.vidaMax / 2; i++) html += corazon(clamp(av.vida - i * 2, 0, 2));
    const v = $('#vida'); v.innerHTML = html;
    v.setAttribute('aria-label', `Vida: ${av.vida / 2} de ${av.vidaMax / 2} corazones`);
    if (av.vida <= 2 && av.vida > 0) v.lastElementChild && [...v.children].forEach(s => s.classList.add('late'));
    h.vida = vida;
  }
  if (h.luces !== av.luces) { const s = $('#luces'); s.querySelector('b').textContent = av.luces; if (h.luces !== undefined) { s.classList.remove('sube'); void s.offsetWidth; s.classList.add('sube'); } h.luces = av.luces; }
  if (h.llaves !== av.llaves) { $('#llaves').hidden = av.llaves <= 0; $('#llaves b').textContent = av.llaves; h.llaves = av.llaves; }
  const escudo = av.objetosClave.has('escudo');
  if (h.escudo !== escudo) { $('#escudo-ico').hidden = !escudo; h.escudo = escudo; h.activa = null; }
  const accion = av.interaccion?.accion ?? null;
  if (h.accion !== accion) {
    const b = $('#b-espada');
    b.classList.toggle('accion', Boolean(accion));
    b.querySelector('small').textContent = accion ?? 'Espada';
    h.accion = accion;
  }
  if (h.activa !== av.activa) cambioBotones();
  const j = av.enemigos.find(e => e.tipo === 'jefe' && e.estado !== 'dormido');
  if (j) $('#jefe-barra i').style.width = Math.max(0, j.hp / j.hpMax * 100) + '%';
}
function cambioBotones() {
  const solar = av.activa === 'solar';
  const hb = $('#b-habilidad');
  hb.classList.toggle('solar', solar);
  hb.classList.remove('bloqueado');
  hb.querySelector('small').textContent = solar ? (av.objetosClave.has('escudo') ? 'Escudo' : 'Rodar') : 'Salto';
  $('#cambiar-cara').src = solar ? RETRATO.lunar : RETRATO.solar;
  $('#b-cambiar').setAttribute('aria-label', solar ? 'Cambiar a Lunar' : 'Cambiar a Solar');
  hudPrevio.activa = av.activa;
}

let zonaTimer = 0;
function mostrarZona(nombre, sub) {
  const z = $('#titulo-zona');
  z.innerHTML = `<small>${sub}</small>${nombre}`;
  z.classList.remove('ver'); void z.offsetWidth; z.classList.add('ver');
  clearTimeout(zonaTimer); zonaTimer = setTimeout(() => z.classList.remove('ver'), 3000);
}

const avisados = new Map();
let avisoTimer = 0;
function avisar(texto, clave = texto) {
  const ahora = performance.now();
  if (avisados.has(clave) && ahora - avisados.get(clave) < 9000) return;
  avisados.set(clave, ahora);
  const a = $('#aviso');
  a.textContent = texto;
  a.classList.add('ver');
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => a.classList.remove('ver'), Math.max(3200, texto.length * 60));
}

// ───────────────────────── diálogos ─────────────────────────
// Cada voz tiene su ritmo (dialogo.mjs): las letras salen con pausas en la puntuación y con efectos (la palabra
// que pesa, el susurro, el temblor). Mientras se habla: franjas de cine, el mundo se oscurece por los bordes, la
// cámara se acerca a quien habla y la música baja. `{ quien: 'silencio', ms }` es un silencio sin palabras.
const dlg = $('#dialogo');
const dlgTexto = dlg.querySelector('.texto'), dlgLector = dlg.querySelector('.lector');
let glifos = [], ritmoAct = null, tEscrito = 0, siguienteGlifo = 0, silencioHasta = 0, focoCharla = null, quienAntes = null, silbas = 0;
let lineaDesde = 0, ultimaSilaba = 0, pregunta = false;

/** Suelta botones y palanca, y borra lo que la rana tenía pulsado y guardado para luego. */
function soltar() { controles.soltarTodo(); av?.olvidarPulsaciones?.(); }

function abrirDialogo() {
  estado = 'dialogo';
  soltar();
  juegoEl.classList.add('sin-controles');
  quienAntes = null;
  vaciarBustos();
  for (const l of cola) if (l && typeof l === 'object') precargarBusto(l.quien, l.cara);
  ocultarFrases();
  taparConsejo(); // mientras alguien habla, el cuaderno espera (y la página vuelve a salir después)
  sonido.atenuar(.4);
  siguienteLinea();
}

/** Dónde está quien habla (para la cámara y las frases sueltas). */
function posicionDe(quien) {
  if (!av) return null;
  if (quien === 'solar' || quien === 'lunar') { const r = av.ranas[quien]; return [r.x, r.y - .5]; }
  if (quien === 'carpa') { const c = av.cosas.find(c => c.tipo === 'carpa'); return c ? [c.x, c.y] : null; }
  if (quien === 'pecas' || quien === 'bruma') { const c = av.cosas.find(c => c.tipo === 'renacuajo' && c.bandera === quien); return c ? [c.x, c.y - .4] : null; }
  if (quien === 'avispa') {
    if (pintor.arrepentida) return [pintor.arrepentida.x, pintor.arrepentida.y - 1];
    const j = av.enemigos.find(e => e.tipo === 'jefe' && !e.muerto);
    return j ? [j.x, j.y - 1.2] : null;
  }
  return null;
}

function siguienteLinea() {
  linea = cola.shift() ?? null;
  if (!linea) { cerrarDialogo(); return; }
  if (typeof linea === 'string') linea = { quien: 'cartel', texto: linea };
  dlg.hidden = false;
  // Lo que sale en un cartel no es una conversación: sin franjas ni cámara.
  juegoEl.classList.toggle('charla', linea.quien !== 'cartel');
  if (linea.musica === 'calla') sonido.callar(true);
  if (linea.quien === 'silencio') {
    // Un silencio: la caja se va, la escena se queda quieta un momento.
    dlg.classList.add('callado');
    callanBustos(linea.caras);
    silencioHasta = t + (linea.ms ?? 900) / 1000;
    lineaDesde = t;
    return;
  }
  dlg.classList.remove('callado');
  focoCharla = posicionDe(linea.quien) ?? focoCharla;
  dlg.className = 'q-' + linea.quien + ' escribiendo';
  if (quienAntes !== linea.quien) { const q = dlg.querySelector('.quien'); q.classList.remove('entra'); void q.offsetWidth; q.classList.add('entra'); }
  quienAntes = linea.quien;
  mostrarBustos(linea);
  dlg.querySelector('.quien span').textContent = NOMBRE[linea.quien] ?? linea.quien;
  const img = dlg.querySelector('.quien img');
  img.src = RETRATO[linea.cara ? linea.quien + '-' + linea.cara : linea.quien] ?? RETRATO[linea.quien] ?? '';
  pintor.carpaHabla = linea.quien === 'carpa';
  const obj = dlg.querySelector('.objeto');
  obj.hidden = !linea.objeto;
  if (linea.objeto) { const g = obj.getContext('2d'); g.clearRect(0, 0, 96, 96); dibujarObjeto(g, linea.objeto, 48, 50, 76, 0); }
  ritmoAct = ritmo(linea.texto, linea.quien);
  glifos = pintarLetras(dlgTexto, ritmoAct);
  dlgLector.textContent = (NOMBRE[linea.quien] ?? '') + ': ' + textoPlano(linea.texto);
  tEscrito = 0; siguienteGlifo = 0; silbas = 0; lineaDesde = t;
  pregunta = /\?[»"]?\s*$/.test(textoPlano(linea.texto));
}

// ───────────────────────── bustos ─────────────────────────
// Dos huecos a los lados de la caja (retratos.mjs): quien habla, iluminado y con un saltito (o temblando si grita);
// quien escucha, enfrente y en penumbra, con la última cara que puso. En los silencios se ven las dos caras.
const bustosEl = $('#bustos');
const huecoEl = { izq: bustosEl.querySelector('.izq'), der: bustosEl.querySelector('.der') };
let huecos = { izq: null, der: null, habla: null }, carasAhora = {};

function precargarBusto(quien, cara) { const b = bustoDe(quien, cara); if (b) new Image().src = b.src; }
function vaciarBustos() {
  huecos = { izq: null, der: null, habla: null }; carasAhora = {};
  for (const fig of Object.values(huecoEl)) { fig.className = 'busto ' + (fig === huecoEl.izq ? 'izq' : 'der'); fig.dataset.quien = ''; }
}
function ponerCaras(caras) {
  for (const [q, c] of Object.entries(caras ?? {})) {
    if (!bustoDe(q)) continue;
    carasAhora[q] = caraDe(q, c);
    if (huecos.izq !== q && huecos.der !== q) huecos = colocar(huecos, q);
  }
}
function mostrarBustos(l) {
  if (!bustoDe(l.quien)) { bustosEl.classList.add('fuera'); return; } // carteles y tesoros: sin bustos
  bustosEl.classList.remove('fuera');
  carasAhora[l.quien] = caraDe(l.quien, l.cara);
  ponerCaras(l.caras);
  huecos = colocar(huecos, l.quien);
  dlg.classList.add('con-busto');
  dlg.classList.toggle('habla-der', huecos.habla === 'der');
  pintarBustos(huecos.habla);
  const fig = huecoEl[huecos.habla];
  fig.classList.remove('salta', 'tiembla'); void fig.offsetWidth;
  fig.classList.add(String(l.texto).includes('^') ? 'tiembla' : 'salta');
}
function callanBustos(caras) {
  if (bustosEl.classList.contains('fuera') && !caras) return;
  bustosEl.classList.remove('fuera');
  ponerCaras(caras);
  pintarBustos(null);
}
function pintarBustos(habla) {
  for (const lado of ['izq', 'der']) {
    const fig = huecoEl[lado], quien = huecos[lado];
    if (!quien) { fig.classList.remove('ver'); continue; }
    const b = bustoDe(quien, carasAhora[quien]);
    const img = fig.querySelector('img');
    if (fig.dataset.quien !== quien) { fig.classList.remove('ver', 'oye'); void fig.offsetWidth; } // entra uno nuevo: sube desde abajo
    if (img.getAttribute('src') !== b.src) img.src = b.src;
    fig.dataset.quien = quien;
    fig.dataset.cara = b.cara;
    fig.classList.toggle('voltea', voltear(lado, b.mira));
    fig.classList.toggle('figura', !b.busto);
    fig.classList.add('ver');
    fig.classList.toggle('oye', habla !== null && lado !== habla);
  }
}

/** Pone cada letra en su sitio (invisible) agrupadas por palabras, para que ninguna palabra se parta. */
function pintarLetras(el, r) {
  el.textContent = '';
  const lista = [];
  let pal = null;
  r.letras.forEach((l, i) => {
    if (l.c === ' ') { pal = null; el.append(' '); lista.push(null); return; }
    if (!pal) { pal = document.createElement('span'); pal.className = 'pal'; el.append(pal); }
    const g = document.createElement('span');
    g.className = 'g' + (l.efectos.length ? ' ' + l.efectos.join(' ') : '');
    g.style.setProperty('--i', i);
    g.textContent = l.c;
    pal.append(g); lista.push(g);
  });
  return lista;
}

function escribir(dt) {
  if (linea.quien === 'silencio') { if (t >= silencioHasta) siguienteLinea(); return; }
  if (siguienteGlifo >= glifos.length) return;
  tEscrito += dt;
  const letrasR = ritmoAct.letras;
  while (siguienteGlifo < glifos.length && letrasR[siguienteGlifo].en <= tEscrito) {
    const g = glifos[siguienteGlifo], l = letrasR[siguienteGlifo];
    siguienteGlifo++;
    if (!g) continue;
    g.classList.add('v');
    // Una sílaba de voz cada pocas letras (no en la puntuación), nunca más de una cada 75 ms. Las preguntas suben al final.
    if (/[\p{L}\p{N}]/u.test(l.c) && silbas++ % 3 === 0 && performance.now() - ultimaSilaba > 75) {
      ultimaSilaba = performance.now();
      const final = pregunta && siguienteGlifo > glifos.length - 4;
      sonido.letra(linea.quien, final ? 'pregunta' : l.efectos.find(e => e !== 'onda') ?? '');
    }
  }
  if (siguienteGlifo >= glifos.length) dlg.classList.remove('escribiendo');
}
function completarLinea() {
  for (; siguienteGlifo < glifos.length; siguienteGlifo++) glifos[siguienteGlifo]?.classList.add('v');
  dlg.classList.remove('escribiendo');
}
function avanzarDialogo() {
  if (!linea) return;
  // Un toque que llega justo al empezar una línea no se la come (ni un silencio que pide su tiempo).
  if (t - lineaDesde < .13) return;
  if (linea.quien === 'silencio') { if (!linea.fija) siguienteLinea(); return; }
  if (siguienteGlifo < glifos.length) { completarLinea(); return; }
  siguienteLinea();
}
function cerrarDialogo() {
  dlg.hidden = true; linea = null;
  vaciarBustos();
  dlg.classList.remove('callado');
  juegoEl.classList.remove('charla');
  focoCharla = null;
  pintor.carpaHabla = false;
  sonido.callar(false);
  sonido.atenuar(1);
  // La Avispa arrepentida se va volando cuando acaba de hablar (en el patio se queda bebiendo).
  if (pintor.arrepentida && !pintor.arrepentida.bebe) pintor.arrepentida.vete = true;
  juegoEl.classList.remove('sin-controles');
  soltar();
  // Tras la piedra: un momento y al patio. Tras la Abuela Carpa: un momento mirando el agua y el epílogo.
  if (vueltaPendiente && !vueltaEn) vueltaEn = t + 1;
  if (finalPendiente) { finalPendiente = false; epilogoEn = t + 2.2; }
  estado = 'jugando';
}
dlg.addEventListener('pointerdown', e => { e.preventDefault(); sonido.despertar(); avanzarDialogo(); });

// ───────────────────────── frases sueltas ─────────────────────────
// Lo que se dice jugando, sin parar el juego: un bocadillo encima de quien habla (BARKS en historia.mjs).
// Una a la vez; las que importan más pasan delante. `una`: solo una vez en toda la partida; `porPelea`: una vez en
// cada pelea con el jefe; `espera`: segundos antes de poder repetirse; `prob`: no siempre se dice.
const capaFrases = $('#frases');
let frase = null, colaFrases = [], frasesPelea = new Set(), ultimaFrase = new Map(), frasePausa = 0;

function decir(id, quienForzado) {
  const b = BARKS[id];
  if (!b || !av) return;
  const quien = quienForzado ?? b.quien;
  let textos = Array.isArray(b.textos) ? b.textos : b.textos[quien];
  // Cuando ya ha aprendido algo, lo que dice jugando cambia.
  const tras = b.tras?.[quien];
  if (tras && av.banderas.has(tras.si)) textos = tras.textos;
  if (!quien || !textos?.length) return;
  if (b.una && av.banderas.has('frase:' + id)) return;
  if (b.porPelea && frasesPelea.has(id)) return;
  if (b.espera && performance.now() - (ultimaFrase.get(id) ?? -1e9) < b.espera * 1000) return;
  if (b.prob !== undefined && Math.random() > b.prob) return;
  if (b.una) av.banderas.add('frase:' + id);
  if (b.porPelea) frasesPelea.add(id);
  ultimaFrase.set(id, performance.now());
  const texto = textos[Math.floor(Math.random() * textos.length)];
  colaFrases.push({ id, quien, texto, prioridad: b.prioridad ?? 1 });
  colaFrases.sort((a, c) => c.prioridad - a.prioridad);
  colaFrases.length = Math.min(colaFrases.length, 3);
  // Una frase importante corta a una que no lo es.
  if (frase && colaFrases[0].prioridad > frase.prioridad + 1) frase.hasta = Math.min(frase.hasta, t + .15);
}

function moverFrases() {
  if (estado !== 'jugando') return;
  if (frase && t >= frase.hasta) { frase.el.classList.remove('ver'); const el = frase.el; setTimeout(() => el.remove(), 300); frase = null; frasePausa = t + .35; }
  if (!frase && colaFrases.length && t >= frasePausa) {
    const f = colaFrases.shift();
    // .frase va al sitio (cada fotograma); .globo, dentro, es el bocadillo que aparece y se va.
    const el = document.createElement('div');
    el.className = 'frase q-' + f.quien;
    const globo = document.createElement('div'); globo.className = 'globo';
    const r = ritmo(f.texto, f.quien);
    if (!['solar', 'lunar'].includes(f.quien)) { const b = document.createElement('b'); b.textContent = NOMBRE[f.quien] ?? f.quien; globo.append(b); }
    const p = document.createElement('span'); p.className = 'dice';
    pintarLetras(p, r).forEach((g, i) => { if (g) { g.classList.add('v'); g.style.transitionDelay = (r.letras[i].en * .6).toFixed(3) + 's'; } });
    globo.append(p);
    el.append(globo);
    el.setAttribute('aria-label', (NOMBRE[f.quien] ?? '') + ': ' + textoPlano(f.texto));
    capaFrases.append(el);
    void el.offsetWidth; el.classList.add('ver');
    if (/[\p{L}]/u.test(f.texto)) sonido.letra(f.quien, f.texto.includes('^') ? 'temblor' : '');
    frase = { ...f, el, hasta: t + duracionFrase(f.texto) };
  }
  if (!frase) return;
  const pos = posicionDe(frase.quien);
  if (!pos) return;
  const T = pintor.tile;
  // Sin tapar el HUD ni la barra del jefe: si quien habla está muy arriba, el bocadillo sale por debajo.
  const techo = juegoEl.classList.contains('jefe') ? 150 : 96;
  const x = clamp((pos[0] - pintor.ox) * T, 70, pintor.ancho - 70);
  let y = (pos[1] - pintor.oy - .55) * T;
  const abajo = y < techo;
  if (abajo) y = Math.max((pos[1] - pintor.oy + 1.5) * T, techo - 62);
  frase.el.classList.toggle('abajo', abajo);
  y = Math.min(y, pintor.alto - 230);
  frase.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}
/** Qué se dice jugando, según lo que pasa. */
function frasesDe(e) {
  const otra = id => (id === 'solar' ? 'lunar' : 'solar');
  switch (e.tipo) {
    case 'empuje': if (av.activa === 'solar' && e.cosa !== 'vasija') decir('dejamelo'); break;
    case 'cambio': decir('se-queda', otra(e.activa)); break;
    case 'sin-camino': decir('atascada', e.rana); break;
    case 'reunidas': decir('reunidas', e.rana); break;
    case 'herida': if (e.vida > 0 && e.vida <= 2) decir('herida', otra(e.rana)); break;
    case 'clavada': {
      if (!e.jefe) break;
      const j = av.enemigos.find(x => x.tipo === 'jefe' && !x.muerto);
      if (j && j.hp <= j.hpMax * .35) decir('tuya');
      else if (av.banderas.has('rescate:bruma')) decir('ahora');
      break;
    }
    case 'pisoton': if (e.jefe) decir('eso-es'); break;
    case 'escudo': decir('te-queda'); break;
    case 'devuelto': if (e.proyectil === 'aguijon') decir('devuelto'); break;
    case 'picado': if (e.jefe) decir('mia'); break;
    case 'jefe-furia': decir('sed'); decir('asustada'); break;
    case 'jefe-aparece': frasesPelea.clear(); break;
    // La rueda vuelve a cantar: lo contrario del principio del capítulo («¿Lo oyes?» «No oigo nada.»).
    case 'rueda-nota': if (e.i === 2) { decir('la-oyes'); decir('la-oigo'); } break;
    // La acequia crecida: los juncos ceden y el agua se va; al bajar del todo, el tronco ya sirve.
    case 'presa': decir('se-va'); break;
    case 'crecida-baja': decir('me-toca'); break;
    default: break;
  }
}
function ocultarFrases() {
  if (frase) { frase.el.remove(); frase = null; }
  colaFrases = [];
}

function finCapitulo() {
  // Primero el epílogo (lo que se ha arreglado y lo que viene); luego el resumen, sobre las dos ranas al atardecer.
  av.banderas.add('visto:epilogo');
  guardar();
  verCine(EPILOGO, 'epilogo', resumenCapitulo);
}
function resumenCapitulo() {
  verLamina(FINAL);
  guardar();
  const min = Math.floor(tiempoJugado / 60), seg = Math.round(tiempoJugado % 60);
  const rescatados = [...av.banderas].filter(b => b.startsWith('rescate:')).length;
  for (const c of consejosNuevos(av.banderas)) av.banderas.add('consejo:' + c.id);
  guardar();
  const apuntados = cuaderno(av.banderas).filter(c => c.tiene).length;
  $('#fin-datos').innerHTML = `<li class="ancho"><b>${apuntados} de ${CONSEJOS.length}</b>páginas en el Cuaderno de la charca</li>`
    + `<li><b>${rescatados} de 2</b>renacuajos</li><li><b>${av.luces}</b>luciérnagas</li>`
    + `<li><b>${av.vidaMax / 2}</b>corazones</li><li><b>${min}:${String(seg).padStart(2, '0')}</b>de aventura</li>`;
  estado = 'fin';
  soltar();
  $('#fin').hidden = false;
}
$('#f-seguir').addEventListener('click', () => {
  $('#fin').hidden = true; quitarLamina(); pintor.arrepentida = null;
  // Tras la vuelta al patio, la orilla vuelve a ser la de siempre (con sus puertas y sus bichos), ya con el agua.
  if (av.final) { sinTituloZona = true; av.cargar(av.nivelId, av.checkpoint); procesar(av.eventos()); }
  sonido.musica(av.nivel.musica); estado = 'jugando';
});
$('#f-portada').addEventListener('click', () => { $('#fin').hidden = true; aPortada(); });

// ───────────────────────── menús ─────────────────────────
function abrirMenu() {
  if (estado !== 'jugando') return;
  estado = 'pausa';
  soltar();
  sonido.pausarMusica(true);
  const min = Math.floor(tiempoJugado / 60);
  $('#menu-resumen').textContent = `${av.nivel.nombre} · ${av.luces} luciérnagas · ${min} min`;
  $('#m-sonido').textContent = 'Sonido: ' + (sonido.activo ? 'sí' : 'no');
  verCuaderno(false); verRegistro(false);
  $('#menu').hidden = false;
}
function cerrarMenu() { $('#menu').hidden = true; estado = 'jugando'; sonido.pausarMusica(false); }
$('#pausa').addEventListener('click', () => { sonido.despertar(); abrirMenu(); });
$('#m-seguir').addEventListener('click', cerrarMenu);
$('#m-sonido').addEventListener('click', e => { sonido.despertar(); const si = sonido.alternar(); e.currentTarget.textContent = 'Sonido: ' + (si ? 'sí' : 'no'); if (si) sonido.pausarMusica(true); });
$('#m-entrada').addEventListener('click', () => {
  // Por si algo se atasca: la sala vuelve a como estaba, lo resuelto sigue resuelto.
  registro.apuntar('volver', { sitio: sitioAhora() });
  const vida = av.vida;
  av.cargar(av.nivelId, av.checkpoint);
  av.vida = vida;
  juegoEl.classList.remove('jefe'); $('#jefe-barra').hidden = true;
  cerrarMenu();
  procesar(av.eventos());
});
$('#m-ayuda').addEventListener('click', () => { $('#ayuda').hidden = !$('#ayuda').hidden; });
// El cuaderno ocupa el menú entero: se esconden los demás botones mientras se lee.
function verCuaderno(si) {
  if (si) pintarCuaderno();
  $('#cuaderno').hidden = !si; $('#ayuda').hidden = true;
  if (si) { $('#registro').hidden = true; $('#menu').classList.remove('viendo-registro'); $('#m-registro').textContent = 'Registro de prueba'; }
  $('#menu').classList.toggle('leyendo', si);
  const n = cuaderno(av.banderas).filter(c => c.tiene).length;
  $('#m-cuaderno').textContent = si ? 'Cerrar el cuaderno' : `Cuaderno de la charca (${n}/${CONSEJOS.length})`;
}
$('#m-cuaderno').addEventListener('click', () => verCuaderno($('#cuaderno').hidden));
// El registro de pruebas: se lee aquí y se copia o comparte a mano. Nada se envía solo.
function verRegistro(si) {
  if (si) {
    verCuaderno(false);
    registro.usar(controles.uso); registro.guardar();
    $('#registro-texto').textContent = registro.texto().split('\n--- datos ---')[0];
  }
  $('#registro').hidden = !si; $('#ayuda').hidden = true;
  $('#menu').classList.toggle('viendo-registro', si);
  $('#m-registro').textContent = si ? 'Cerrar el registro' : 'Registro de prueba';
}
$('#m-registro').addEventListener('click', () => verRegistro($('#registro').hidden));
$('#r-copiar').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(registro.texto()); b.textContent = 'Copiado'; }
  catch {
    // Sin portapapeles: se deja el texto seleccionado para copiarlo a mano.
    const sel = getSelection(), rango = document.createRange();
    rango.selectNodeContents($('#registro-texto')); sel.removeAllRanges(); sel.addRange(rango);
    b.textContent = 'Seleccionado: cópialo';
  }
  setTimeout(() => { b.textContent = 'Copiar'; }, 2200);
});
if (navigator.share) {
  $('#r-compartir').hidden = false;
  $('#r-compartir').addEventListener('click', () => { navigator.share({ title: 'Registro de prueba · Charca Brava', text: registro.texto() }).catch(() => {}); });
}
$('#r-borrar').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro?'; setTimeout(() => { delete b.dataset.seguro; b.textContent = 'Borrar'; }, 3000); return; }
  delete b.dataset.seguro; b.textContent = 'Borrar';
  registro.borrar();
  $('#registro-texto').textContent = registro.texto().split('\n--- datos ---')[0];
});
$('#m-prologo').addEventListener('click', () => {
  $('#menu').hidden = true;
  const pista = sonido.pista;
  verCine(PROLOGO, 'prologo', () => { quitarLamina(); sonido.musica(pista); sonido.pausarMusica(true); estado = 'pausa'; $('#menu').hidden = false; });
});
$('#m-salir').addEventListener('click', () => { $('#menu').hidden = true; aPortada(); });
// ───────────────────────── historia: prólogo, cuaderno y lo que se aprende al caer ─────────────────────────
const intentos = new Map();
let cinem = null, sinTituloZona = false, tituloFin = null;

/** Una lámina pintada de fondo (portada, pantalla final). */
function verLamina(def) { cine.escena(def); juegoEl.classList.add('con-cine'); }
function quitarLamina() { cine.apagar(); juegoEl.classList.remove('con-cine'); }

/**
 * Una cinemática: láminas pintadas a pantalla completa con su rótulo (prólogo y epílogo).
 * Se pasa tocando o sola, sin prisa; «Saltar» la termina. `pista`: la música que suena mientras.
 */
function verCine(lista, pista, alAcabar) {
  estado = 'prologo';
  soltar();
  cinem = { lista, i: -1, alAcabar, timer: 0, tocado: 0 };
  if (pista) sonido.musica(pista);
  cine.precargar(lista);
  juegoEl.classList.add('en-prologo', 'con-cine');
  $('#prologo').hidden = false;
  siguienteRotulo();
}
function siguienteRotulo() {
  if (!cinem) return;
  clearTimeout(cinem.timer);
  cinem.i++;
  cinem.tocado = performance.now();
  const r = cinem.lista[cinem.i];
  if (!r) { acabarCine(); return; }
  cine.escena(r);
  if (r.sonido) sonido.evento({ tipo: r.sonido });
  const el = $('#prologo');
  const p = el.querySelector('.texto');
  p.textContent = r.texto;
  for (const x of [p, el.querySelector('.pie')]) { x.classList.remove('ver'); x.style.animation = 'none'; void x.offsetWidth; x.style.animation = ''; }
  p.classList.add('ver');
  el.querySelector('.pie').hidden = cinem.i > 0;
  el.querySelector('.puntos').textContent = cinem.lista.map((_, i) => i === cinem.i ? '●' : '○').join(' ');
  // Si nadie toca, pasa sola cuando da tiempo a leerla con calma.
  cinem.timer = setTimeout(siguienteRotulo, (6 + r.texto.length * .07) * 1000);
}
/** Un toque pasa al siguiente rótulo (sin saltarse dos por un doble toque). */
function tocarRotulo() { if (cinem && performance.now() - cinem.tocado > 700) siguienteRotulo(); }
function acabarCine() {
  const c = cinem;
  cinem = null;
  if (c) clearTimeout(c.timer);
  juegoEl.classList.remove('en-prologo');
  $('#prologo').hidden = true;
  c?.alAcabar?.();
}
$('#prologo').addEventListener('pointerdown', e => { if (e.target.closest('#p-saltar')) return; e.preventDefault(); sonido.despertar(); tocarRotulo(); });
$('#p-saltar').addEventListener('click', acabarCine);

/** «Capítulo I · El molino que no canta», sobre el mundo, antes de empezar a jugar. */
function tituloCapitulo(alAcabar) {
  estado = 'titulo';
  juegoEl.classList.add('en-titulo');
  const el = $('#titulo-capitulo');
  el.classList.remove('ver'); void el.offsetWidth; el.classList.add('ver');
  sonido.evento({ tipo: 'capitulo' });
  tituloFin = () => { tituloFin = null; juegoEl.classList.remove('en-titulo'); alAcabar(); };
  setTimeout(() => tituloFin?.(), reducido ? 2200 : 3800);
}
function acabarTitulo() { tituloFin?.(); }

/** Apunta en el cuaderno el primer consejo ganado (de uno en uno, sin parar el juego). */
let consejoHasta = 0, consejoVisto = null, consejoTimer = 0;
function apuntarConsejos() {
  if (t < consejoHasta) return;
  const c = consejosNuevos(av.banderas)[0];
  if (!c) return;
  av.banderas.add('consejo:' + c.id);
  guardar();
  const el = $('#consejo');
  el.querySelector('q').textContent = c.texto;
  el.querySelector('cite').textContent = NOMBRE[c.quien] ?? c.quien;
  el.className = 'q-' + c.quien;
  void el.offsetWidth; el.classList.add('ver');
  sonido.evento({ tipo: 'consejo' });
  const dura = Math.max(4.5, c.texto.length * .06);
  consejoHasta = t + dura + .8;
  consejoVisto = c.id;
  clearTimeout(consejoTimer);
  consejoTimer = setTimeout(() => { el.classList.remove('ver'); consejoVisto = null; }, dura * 1000);
}
/** Quita el consejo que se está leyendo; si no dio tiempo a leerlo, vuelve a salir más tarde. */
function taparConsejo() {
  if (consejoVisto) { av.banderas.delete('consejo:' + consejoVisto); consejoVisto = null; }
  clearTimeout(consejoTimer);
  $('#consejo').classList.remove('ver');
  consejoHasta = 0;
}
function pintarCuaderno() {
  $('#cuaderno').innerHTML = cuaderno(av.banderas).map(c => c.tiene
    ? `<li class="q-${c.quien}"><q>${c.texto}</q><cite>${NOMBRE[c.quien] ?? c.quien}</cite></li>`
    : '<li class="falta">· · · <small>Se apunta al vivirlo</small></li>').join('');
}
/** Al caer: ánimo, qué os ha pillado y cómo evitarlo; desde el tercer intento, una ayuda más clara. */
function pantallaCaer(causa, n) {
  $('#derrota-charla').innerHTML = alCaer(causa, n).map(l => `<p class="q-${l.quien}"><b>${NOMBRE[l.quien]}</b> ${l.texto}</p>`).join('');
  $('#derrota-intento').textContent = n > 1 ? `Intento ${n} aquí · Cada intento cuenta` : 'Cada intento cuenta';
}

$('#d-otra').addEventListener('click', () => {
  $('#derrota').hidden = true;
  av.reintentar();
  ocultarFrases();
  juegoEl.classList.remove('jefe'); $('#jefe-barra').hidden = true;
  estado = 'jugando';
  procesar(av.eventos());
});
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (estado === 'jugando') abrirMenu(); else if (estado === 'pausa') cerrarMenu(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { guardar(); if (estado === 'jugando') abrirMenu(); } });

function aPortada() {
  guardar();
  sonido.musica(null);
  estado = 'portada';
  juegoEl.classList.add('en-portada');
  juegoEl.classList.remove('jefe', 'sin-controles');
  $('#jefe-barra').hidden = true;
  dlg.hidden = true; linea = null; cola = [];
  ocultarFrases(); focoCharla = null; juegoEl.classList.remove('charla'); sonido.callar(false); sonido.atenuar(1);
  const g = leerGuardado();
  $('#b-jugar').textContent = g ? 'Continuar' : 'Jugar';
  $('#b-nueva').hidden = !g;
  $('#portada').hidden = false;
  verLamina(PORTADA);
}

// Para pruebas y depuración.
globalThis.aventura = { get av() { return av; }, pintor, fx, sonido, cine, get estado() { return estado; }, guardar, CLAVE, finCapitulo };

iniciar();
