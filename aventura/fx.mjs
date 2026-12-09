// Charca Brava · Aventura — efectos: partículas, temblor, destellos y luces breves.
// Reaccionan a los eventos del núcleo. Todo en casillas; el pintor los pasa a píxeles.

const TAU = Math.PI * 2;
const MAX = 260;

export class Efectos {
  constructor({ reducido = false } = {}) {
    this.p = [];
    this.luces = [];
    this.temblor = null;
    this.fuerza = 0;
    this.reducido = reducido;
    this.flash = 0;
    this.flashColor = '255,255,255';
    this.camaraLenta = 0;
  }

  agitar(f) { if (!this.reducido) this.fuerza = Math.max(this.fuerza, f); }
  destello(a = .5, color = '255,255,255') { if (!this.reducido) { this.flash = Math.max(this.flash, a); this.flashColor = color; } }

  /** Añade n partículas. */
  echar(n, f) { for (let i = 0; i < n && this.p.length < MAX; i++) this.p.push(f(i)); }

  luzBreve(x, y, r = 1.5, a = .9, dur = .35) { this.luces.push({ x, y, r, a, a0: a, t: 0, dur }); }

  /** Traduce los eventos del núcleo en efectos. */
  evento(e, av) {
    const R = Math.random;
    switch (e.tipo) {
      case 'espada': break;
      case 'golpe': {
        this.agitar(e.fuerte ? 5 : 3);
        const color = e.enemigo === 'jefe' ? '#ffd36a' : '#fff1b0';
        this.echar(e.fuerte ? 14 : 9, () => chispa(e.x, e.y - .3, color, 4 + R() * 4));
        this.echar(1, () => ({ tipo: 'aro', x: e.x, y: e.y - .3, t: 0, dur: .25, r0: .1, r1: e.fuerte ? 1 : .7, color: '255,240,190' }));
        this.luzBreve(e.x, e.y - .3, 1.6, .9, .2);
        break;
      }
      case 'clanc':
        this.agitar(2);
        this.echar(8, () => chispa(e.x, e.y - .3, '#d8f4ff', 5 + R() * 3));
        this.luzBreve(e.x, e.y - .3, 1.2, .7, .15);
        break;
      case 'muere':
        // La silueta blanca se hincha y se deshace en humo y chispas.
        if (this.p.length < MAX) this.p.push({ tipo: 'restos', clave: e.enemigo, x: e.x, y: e.y, z: e.vuela ? .45 : 0, flip: e.flip, t: 0, dur: .3 });
        this.echar(14, () => humo(e.x, e.y - .3, 'rgba(255,255,255,'));
        this.echar(8, () => chispa(e.x, e.y - .3, '#ffe9a0', 3 + R() * 2));
        this.echar(1, () => ({ tipo: 'aro', x: e.x, y: e.y - .3, t: 0, dur: .3, r0: .2, r1: .9, color: '255,250,220' }));
        this.luzBreve(e.x, e.y - .3, 1.4, .8, .25);
        break;
      case 'carga-lista':
        this.echar(8, () => chispa(e.x, e.y - .55, e.rana === 'solar' ? '#ffe9a0' : '#c9f3ff', 3));
        this.luzBreve(e.x, e.y - .5, 1.1, .7, .2);
        break;
      case 'remolino': {
        this.agitar(3);
        const color = e.rana === 'solar' ? '255,226,140' : '190,240,255';
        this.echar(1, () => ({ tipo: 'aro', x: e.x, y: e.y, t: 0, dur: .38, r0: .3, r1: e.radio, color, plano: true }));
        this.echar(10, () => hoja(e.x, e.y - .2, R() < .5 ? '#6c9a3c' : '#4d7a2e'));
        this.echar(8, () => humo(e.x, e.y, 'rgba(230,220,190,', .3));
        this.luzBreve(e.x, e.y - .4, 2.2, .8, .35);
        break;
      }
      case 'voltereta': this.echar(5, () => humo(e.x - e.dx * .2, e.y + .05, 'rgba(225,215,185,', .3)); break;
      case 'fin-voltereta': this.echar(4, () => humo(e.x, e.y + .05, 'rgba(225,215,185,', .26)); break;
      case 'corte':
        this.echar(10, () => hoja(e.x, e.y - .3, R() < .5 ? '#6c9a3c' : '#4d7a2e'));
        break;
      case 'vasija':
        this.echar(9, () => trozo(e.x, e.y - .3, R() < .5 ? '#a65a2e' : '#7a3e1e'));
        this.echar(5, () => humo(e.x, e.y - .2, 'rgba(210,180,140,'));
        break;
      case 'salto':
        if (e.lejos) this.echar(6, () => humo(e.x, e.y, 'rgba(230,240,220,', .35));
        break;
      case 'aterriza':
        if (e.nenufar) { this.onda(e.x, e.y); this.echar(6, () => gota(e.x, e.y)); }
        else this.echar(7, () => humo(e.x, e.y, 'rgba(230,220,190,', .4));
        break;
      case 'chapuzon':
        this.onda(e.x, e.y); this.onda(e.x, e.y, .3);
        this.echar(14, () => gota(e.x, e.y));
        break;
      case 'tronco-agua':
        this.agitar(3); this.onda(e.x, e.y); this.onda(e.x, e.y, .25);
        this.echar(18, () => gota(e.x, e.y));
        break;
      case 'empuje': this.echar(4, () => humo(e.x, e.y + .3, 'rgba(200,190,170,', .3)); break;
      case 'tope': this.agitar(1); break;
      // Un bloque o tronco encajado vuelve a su sitio: polvo donde estaba y donde reaparece.
      case 'atasco':
        if (e.de) this.echar(8, () => humo(e.de[0], e.de[1] + .2, 'rgba(210,200,180,', .45));
        this.echar(10, () => humo(e.x, e.y + .2, 'rgba(230,220,200,', .45));
        this.echar(6, () => chispa(e.x, e.y - .3, '#fff6d8', 3));
        break;
      case 'trompazo':
        this.agitar(4);
        this.echar(10, () => humo(e.x, e.y, 'rgba(200,190,170,', .45));
        this.echar(5, () => chispa(e.x, e.y - .3, '#fff', 4));
        break;
      case 'herida':
        this.agitar(6); this.destello(.35, '255,60,60');
        this.echar(8, () => chispa(e.x, e.y - .5, '#ff9a8a', 4));
        break;
      case 'luz':
        this.echar(6, () => chispa(e.x, e.y - .45, '#fff3b0', 2.5));
        this.luzBreve(e.x, e.y - .4, 1.4, .8, .3);
        break;
      case 'corazon': this.echar(8, () => chispa(e.x, e.y - .4, '#ff8aa0', 2.5)); break;
      case 'losa': this.echar(5, () => humo(e.x, e.y + .2, 'rgba(180,230,255,', .3)); break;
      case 'mecanismo': this.agitar(2); break;
      case 'abre-cerradura': this.agitar(3); this.echar(10, () => chispa(e.x, e.y, '#ffd86a', 3)); break;
      case 'cofre':
        this.echar(22, () => chispa(e.x, e.y - .6, '#ffe58a', 3 + R() * 3));
        this.luzBreve(e.x, e.y - .5, 3, 1, 1.2);
        this.destello(.25, '255,240,190');
        break;
      case 'aparece': this.echar(20, () => chispa(e.x, e.y - .3, '#c9f3ff', 3)); this.luzBreve(e.x, e.y, 2.5, 1, 1); break;
      case 'clavada':
        this.agitar(e.jefe ? 7 : 3);
        this.echar(e.jefe ? 16 : 8, () => humo(e.x, e.y, 'rgba(210,200,180,', .5));
        break;
      case 'devuelto': this.echar(10, () => chispa(e.x, e.y - .3, '#fff3b0', 5)); this.luzBreve(e.x, e.y, 1.5, 1, .25); break;
      case 'sacude': this.echar(8, () => humo(e.x, e.y, 'rgba(210,200,180,', .4)); break;
      case 'jefe-aparece': this.agitar(4); break;
      case 'jefe-furia': this.agitar(6); this.destello(.4, '255,120,60'); break;
      case 'jefe-vencida':
        this.agitar(10); this.destello(.8); this.camaraLenta = 1.1;
        this.echar(30, () => chispa(e.x, e.y - .5, R() < .5 ? '#ffe58a' : '#fff', 6 + R() * 4));
        break;
      case 'jefe-fin': this.echar(20, () => chispa(e.x, e.y - .5, '#ffe58a', 3)); break;
      // Bichos de la fase 1.
      case 'burbujas': this.onda(e.x, e.y); this.echar(4, () => gota(e.x, e.y)); break;
      case 'escupe': this.onda(e.x, e.y); this.echar(6, () => gota(e.x, e.y)); break;
      case 'chapoteo': this.onda(e.x, e.y); this.onda(e.x, e.y, .2); this.echar(8, () => gota(e.x, e.y)); break;
      case 'salpica': this.echar(9, () => trozo(e.x, e.y - .3, R() < .5 ? '#6b4a2a' : '#4a3018')); break;
      case 'brinco': this.echar(5, () => humo(e.x, e.y, 'rgba(225,215,185,', .3)); break;
      case 'pisotazo':
        this.agitar(3);
        this.echar(1, () => ({ tipo: 'aro', x: e.x, y: e.y, t: 0, dur: .32, r0: .2, r1: 1.05, color: '255,220,160', plano: true }));
        this.echar(10, () => humo(e.x, e.y, 'rgba(225,215,185,', .45));
        break;
      case 'pisoton':
        this.agitar(3);
        this.echar(1, () => ({ tipo: 'aro', x: e.x, y: e.y, t: 0, dur: .28, r0: .1, r1: .8, color: '200,240,255', plano: true }));
        this.echar(8, () => chispa(e.x, e.y - .3, '#c9f3ff', 4));
        break;
      case 'volteo':
        this.agitar(3);
        this.echar(8, () => chispa(e.x, e.y - .4, '#fff1b0', 4));
        this.echar(6, () => humo(e.x, e.y, 'rgba(225,215,185,', .35));
        this.luzBreve(e.x, e.y - .3, 1.3, .7, .2);
        break;
      case 'se-endereza': this.echar(4, () => humo(e.x, e.y, 'rgba(225,215,185,', .3)); break;
      // La rueda del molino arranca (polvo del eje), canta (gotas de las palas, la primera más) y suelta el agua.
      case 'rueda-cruje':
        this.agitar(1.5);
        this.echar(9, () => humo(e.x - .3, e.y, 'rgba(205,185,150,', .3));
        break;
      case 'rueda-nota':
        this.echar(e.i === 0 ? 9 : 4, () => gota(e.x + (R() - .5) * .5, e.y + .7));
        this.luzBreve(e.x, e.y, 1.3, e.i === 0 ? .45 : .28, .5);
        break;
      case 'agua-corre': this.onda(e.x, e.y); this.echar(10, () => gota(e.x, e.y)); break;
      // La presa de juncos cede: más hojas, el agua salta y se agita un poco todo.
      case 'presa':
        this.agitar(1.5);
        this.onda(e.x, e.y); this.onda(e.x, e.y, .2);
        this.echar(14, () => gota(e.x + .3, e.y));
        this.echar(8, () => hoja(e.x + .2, e.y - .2, R() < .5 ? '#6c9a3c' : '#4d7a2e'));
        break;
      case 'crecida-baja': this.onda(e.x, e.y - 1.2, .1); break;
      case 'agua-llega':
        this.agitar(1);
        this.onda(e.x, e.y); this.onda(e.x, e.y, .25); this.onda(e.x, e.y, .5);
        this.echar(16, () => gota(e.x, e.y));
        break;
      default: break;
    }
    void av;
  }

  onda(x, y, retraso = 0) { if (this.p.length < MAX) this.p.push({ tipo: 'onda', x, y, t: -retraso, dur: .9 }); }

  actualizar(dt) {
    if (this.fuerza > 0) {
      const a = Math.random() * TAU;
      this.temblor = { x: Math.cos(a) * this.fuerza, y: Math.sin(a) * this.fuerza };
      this.fuerza = Math.max(0, this.fuerza - dt * 30);
    } else this.temblor = null;
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.camaraLenta = Math.max(0, this.camaraLenta - dt);
    for (const p of this.p) {
      p.t += dt;
      if (p.t < 0) continue;
      if (p.vx !== undefined) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.vz !== undefined) { p.z += p.vz * dt; p.vz -= (p.g ?? 9) * dt; if (p.z < 0) { p.z = 0; p.vz *= -.3; p.vx *= .6; p.vy *= .6; } }
        p.vx *= Math.exp(-dt * (p.roce ?? 2)); p.vy *= Math.exp(-dt * (p.roce ?? 2));
      }
      if (p.giro !== undefined) p.a += p.giro * dt;
    }
    this.p = this.p.filter(p => p.t < p.dur);
    for (const l of this.luces) { l.t += dt; l.a = l.a0 * (1 - l.t / l.dur); }
    this.luces = this.luces.filter(l => l.t < l.dur);
  }

  dibujar(g, P, t) {
    const T = P.tile;
    for (const p of this.p) {
      if (p.t < 0) continue;
      const k = p.t / p.dur, X = P.px(p.x), Y = P.py(p.y) - (p.z ?? 0) * T;
      if (X < -T || Y < -T || X > P.ancho + T || Y > P.alto + T) continue;
      switch (p.tipo) {
        case 'chispa': {
          g.globalCompositeOperation = 'lighter';
          g.strokeStyle = p.color; g.globalAlpha = 1 - k; g.lineWidth = Math.max(1.5, T * .05 * (1 - k));
          g.beginPath(); g.moveTo(X, Y); g.lineTo(X - p.vx * T * .03, Y - p.vy * T * .03); g.stroke();
          g.globalCompositeOperation = 'source-over';
          break;
        }
        case 'humo': {
          g.fillStyle = p.color + (.45 * (1 - k)) + ')';
          g.beginPath(); g.arc(X, Y, T * p.r * (.4 + k * .8), 0, TAU); g.fill();
          break;
        }
        case 'hoja': case 'trozo': {
          g.save(); g.translate(X, Y); g.rotate(p.a); g.globalAlpha = 1 - Math.max(0, k - .7) / .3;
          g.fillStyle = p.color;
          if (p.tipo === 'hoja') { g.beginPath(); g.ellipse(0, 0, T * .09, T * .03, 0, 0, TAU); g.fill(); }
          else g.fillRect(-T * .05, -T * .04, T * .1, T * .08);
          g.restore();
          break;
        }
        case 'gota': {
          g.fillStyle = `rgba(220,245,255,${1 - k})`;
          g.beginPath(); g.arc(X, Y, T * .04, 0, TAU); g.fill();
          break;
        }
        case 'onda': {
          g.strokeStyle = `rgba(225,248,255,${.7 * (1 - k)})`; g.lineWidth = Math.max(1, T * .04);
          g.beginPath(); g.ellipse(X, Y, T * (.2 + k * .9), T * (.1 + k * .45), 0, 0, TAU); g.stroke();
          break;
        }
        case 'aro': {
          // `plano`: un aro en el suelo (elipse), como la onda del remolino.
          const rr = T * (p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - k, 2)));
          g.strokeStyle = `rgba(${p.color},${.8 * (1 - k)})`; g.lineWidth = T * (p.plano ? .1 : .06) * (1 - k) + 1;
          g.beginPath(); if (p.plano) g.ellipse(X, Y, rr, rr * .5, 0, 0, TAU); else g.arc(X, Y, rr, 0, TAU); g.stroke();
          break;
        }
        case 'restos': P.restos(p, k); break;
        default: break;
      }
    }
    g.globalAlpha = 1;
    if (this.flash > 0) { g.fillStyle = `rgba(${this.flashColor},${this.flash})`; g.fillRect(0, 0, P.ancho, P.alto); }
    void t;
  }
}

function chispa(x, y, color, v) {
  const a = Math.random() * TAU, s = v * (.5 + Math.random() * .7);
  return { tipo: 'chispa', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, roce: 5, t: 0, dur: .25 + Math.random() * .25, color };
}
function humo(x, y, color, r = .35) {
  const a = Math.random() * TAU, s = .6 + Math.random();
  return { tipo: 'humo', x: x + Math.cos(a) * .15, y: y + Math.sin(a) * .08, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5 - .2, roce: 3, t: 0, dur: .45 + Math.random() * .3, color, r };
}
function hoja(x, y, color) {
  const a = Math.random() * TAU, s = 1.5 + Math.random() * 2;
  return { tipo: 'hoja', x, y, z: .3, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .6, vz: 2 + Math.random() * 2, g: 6, roce: 2.5, t: 0, dur: .9 + Math.random() * .5, color, a: Math.random() * 6, giro: (Math.random() - .5) * 14 };
}
function trozo(x, y, color) {
  const a = Math.random() * TAU, s = 1.5 + Math.random() * 2.5;
  return { tipo: 'trozo', x, y, z: .2, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .6, vz: 2.5 + Math.random() * 2, g: 12, roce: 2, t: 0, dur: .9, color, a: Math.random() * 6, giro: (Math.random() - .5) * 18 };
}
function gota(x, y) {
  const a = Math.random() * TAU, s = .8 + Math.random() * 1.6;
  return { tipo: 'gota', x, y, z: 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: 2.5 + Math.random() * 2.5, g: 12, roce: 1, t: 0, dur: .6 + Math.random() * .3 };
}
