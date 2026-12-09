// Charca Brava · Aventura — Capítulo I: «El molino que no canta».
// Mapas en texto: cada carácter es una casilla (véase LEYENDA en nucleo.mjs).
// Norte arriba. Las ranas entran por el sur y suben hasta el molino.

/** Centro de la casilla donde está `c` en el mapa. */
function en(mapa, c) {
  for (let y = 0; y < mapa.length; y++) {
    const x = mapa[y].indexOf(c);
    if (x >= 0) return [x + .5, y + .5];
  }
  throw new Error('No está la marca ' + c);
}

// Los diálogos se escriben con subtexto: nadie dice la moraleja (docs/aventura/HISTORIA.md, docs/aventura/DIALOGOS.md).
// Marcas del texto (dialogo.mjs): *pesa*, ~ondea~, ^tiembla^, _bajito_ y | (un silencio dentro de la frase).
// El tercero es la cara del busto (retratos.mjs) o, si hace falta más, un objeto: dice('solar', 'Ya.', 'sonrisa').
const dice = (quien, texto, mas) => ({ quien, texto, ...(typeof mas === 'string' ? { cara: mas } : mas) });
// La Avispa, ya vencida: su retrato es el de la Avispa arrepentida.
const arrepentida = (texto, mas) => ({ quien: 'avispa', cara: 'arrepentida', texto, ...mas });
/**
 * Un silencio sin palabras: la caja se va y la escena se queda quieta. `fija`: no se puede saltar.
 * `caras`: cómo se quedan mirando (p. ej. { carpa: 'triste' }); quien no esté en pantalla, sale.
 */
const calla = (ms = 900, fija = false, caras) => ({ quien: 'silencio', ms, fija, ...(caras ? { caras } : {}) });

// ───────────────────────── La Orilla ─────────────────────────
const ORILLA = [
  'TTTTTTTTTTTTTTTTTTTTTT', //  0
  'TTTTTTTTX!!!!TTTTTTTTT', //  1  el molino (5×4; la puerta da al camino)
  'TTh.T...!!!!!~~~~~~~TT', //  2  canal del molino
  'TT....*.!!!!!~~~~~~~~T', //  3
  'TTo.f...!!!!!~~~~~~~~T', //  4
  'TT....___::__w_,,jj.TT', //  5  w: el caz de salida, seco (baja de la rueda a la acequia)
  'TT.a..__e::__w__,j.fTT', //  6
  'TT.......34Y.w*.....TT', //  7
  'TTT..*..wBBwwws..h.TTT', //  8  B: pasarela sobre el caz
  'TT.f...Tw::T..o.....TT', //  9
  'TT.jj..Tw::T.....jj.TT', // 10
  'TT,,,,,,w::,,,,,,,,,,T', // 11
  'T~~~~p~~~~~~~~J~~~~~~T', // 12  la acequia; J: juncos que le tapan la salida
  'TTrrrrrrrrrrrrDooTTTTT', // 13  r: la acequia crecida, sobre la orilla; D: la pasarela
  'TTrrrrrrrrrrrrro.TTTTT', // 14  (rocas y no árboles junto a la salida: que se vea el agua que se cuela)
  'TT,,,,,,,,L:,,,,,f,,TT', // 15  el tronco de Solar, en la orilla
  'TT.m..h...::..L..j..TT', // 16
  'TT*.fs.jj.::.....m..TT', // 17
  'TT..o..*..::P.....h.TT', // 18  losa del puente
  'TT,,,,,,,,,,,,,,TTTTTT', // 19
  'T~~~~~~~~~==~~~~~~~~~T', // 20  el arroyo (tres de ancho)
  'T~~~~n~~~~==~n~n~,C~~T', // 21  nenúfares, puente y la isla del cofre
  'T~~~~~~~A~==~~~~~~~p~T', // 22  la Abuela Carpa, junto a la orilla
  'TT,,,,,,,,,,,,,,TTTTTT', // 23
  'TT..j.....::....jj..TT', // 24
  'TT.f...*..::..m.....TT', // 25
  'TT..jj....::.....v..TT', // 26
  'TTT...c...::...h...TTT', // 27
  'TT..h..o..::..jjj...TT', // 28
  'TT.v......::.....f..TT', // 29
  'TT...*...S::........TT', // 30
  'TT..jjj...::...*..h.TT', // 31
  'TT.f......12.....j..TT', // 32
  'TTT..*.........o...TTT', // 33
  'TTTT..h..jj.....TTTTTT', // 34
  'TTTTTTTTTTTTTTTTTTTTTT'  // 35
];

const orilla = {
  nombre: 'La Orilla',
  musica: 'orilla',
  mapa: ORILLA,
  leyenda: {
    '1': { suelo: 'camino' }, '2': { suelo: 'camino' }, '3': { suelo: 'camino' }, '4': { suelo: 'camino' },
    '!': { suelo: 'hierba' },
    w: { suelo: 'arena', cauce: true },
    B: { suelo: 'arena', cauce: true, cosa: { tipo: 'puente', grupo: 'pasarela' } },
    r: { suelo: 'agua', crecida: true },
    D: { suelo: 'agua', crecida: true, cosa: { tipo: 'puente', grupo: 'pasarela' } },
    J: { suelo: 'agua', cosa: { tipo: 'juncos', presa: true } },
    X: { suelo: 'hierba', cosa: { tipo: 'edificio', variante: 'molino', w: 5, h: 4, puerta: 2 } },
    P: { suelo: 'arena', cosa: { tipo: 'placa', grupo: 'puente-arroyo' } },
    '=': { suelo: 'agua', cosa: { tipo: 'puente', grupo: 'puente-arroyo' } },
    C: { suelo: 'arena', cosa: { tipo: 'cofre', bandera: 'isla', contiene: 'corazon', texto: '¡Un corazón de nenúfar! Ahora aguantáis un golpe más.' } },
    // La Abuela Carpa: se presenta al llegar al arroyo (disparador «carpa») y después da la pista de lo que falta.
    A: { suelo: 'agua', cosa: { tipo: 'carpa', bandera: 'carpa', segun: [
      { falta: 'grupo:puente-arroyo', lineas: [
        dice('carpa', 'Al otro lado hay una losa vieja. Quien llegue primero puede tender el puente.'),
        dice('solar', 'O sea, Lunar.', 'sonrisa')
      ] },
      { falta: 'agua:acequia', lineas: [
        dice('carpa', 'Si nadie corta los juncos de la salida, el agua se queda. Como yo, tres noches.', 'ironica'),
        dice('solar', 'Juncos. Eso es cosa de Lunar.', 'sonrisa')
      ] },
      { falta: 'disp:ver-molino', lineas: [
        dice('carpa', 'Un tronco empujado al agua flota. Para eso no hace falta saltar.'),
        dice('lunar', 'Eso es cosa tuya, Solar.', 'picara')
      ] },
      { falta: 'jefe:molino', lineas: [
        dice('carpa', 'Las puertas del molino piden dos. Las cuatro familias lo quisieron así.', 'ironica'),
        dice('carpa', 'Y si caéis, volved. El agua no tiene prisa.')
      ] },
      { lineas: [
        dice('carpa', 'El agua baja fría, como cuando yo era joven.', 'ironica'),
        dice('carpa', 'Pero escuchad… las raíces suenan raro.', 'triste')
      ] }
    ] } },
    S: { suelo: 'hierba', cosa: { tipo: 'cartel', texto: [
      dice('cartel', 'CHARCA BRAVA · Al norte, el molino.'),
      dice('cartel', 'Mueve con el joystick. ESPADA corta juncos… y otras cosas.')
    ] } },
    Y: { suelo: 'piedra', cosa: { tipo: 'cartel', texto: [
      dice('cartel', 'MOLINO DE LA CHARCA. Muele cuando canta la rueda.'),
      dice('cartel', 'Debajo, arañado en la madera: «MÍO». Y más abajo, más pequeño: «mío».')
    ] } }
  },
  grupos: { pasarela: { abierto: true }, 'puente-arroyo': { aviso: '¡Se ha tendido un puente!', dialogo: [
    dice('lunar', '¡*Primera*!', 'entusiasmo'),
    calla(800),
    dice('lunar', 'Desde aquí se te ve pequeñita, Solar.', 'picara'),
    dice('solar', 'Es la distancia.', 'sonrisa'),
    dice('lunar', '…Ahí va tu puente.', 'pensativa'),
    dice('solar', 'Ya era hora.', 'sonrisa')
  ] } },
  entradas: {
    inicio: { solar: en(ORILLA, '1'), lunar: en(ORILLA, '2'), cara: 'espalda' },
    'desde-molino': { solar: en(ORILLA, '3'), lunar: en(ORILLA, '4'), cara: 'frente' }
  },
  disparadores: [
    { x: 4, y: 24.2, w: 11, h: 1.4, bandera: 'carpa', dialogo: [
      dice('carpa', '_Blub…_ Las ranas del Eclipse. Os imaginaba más altas.', 'ironica'),
      dice('lunar', 'Y nosotras a ti, más pequeña.', 'picara'),
      dice('carpa', 'La piedra del molino se ha callado. Sin su canción, la rueda no gira.'),
      dice('carpa', 'Lo levantaron cuatro familias, piedra a piedra. Para callarlo bastó una avispa.', 'triste'),
      dice('solar', '¿Y por qué no has pedido ayuda antes?'),
      calla(1100, false, { carpa: 'triste' }),
      dice('carpa', '…Porque antes yo llegaba nadando hasta allí. *Sola.*', 'triste'),
      dice('lunar', 'Pues ahora vamos nosotras. ¡Yo primero!', 'entusiasmo'),
      dice('solar', 'Tú saltas. Yo empujo. Mitad y mitad.', 'firme')
    ] },
    { x: 2, y: 23, w: 14, h: 1.2, bandera: 'ver-arroyo', aviso: 'Solar no sabe saltar. Lunar sí: pulsa SALTO mirando a un nenúfar.' },
    // Desde la orilla se ve el patio y la rueda quieta al otro lado del agua: nadie dice qué hacer.
    { x: 1, y: 15, w: 20, h: 1.4, bandera: 'ver-acequia', dialogo: [
      dice('lunar', 'Ayer esto era un charco. Hoy no lo salto ni yo.', 'pensativa'),
      dice('solar', 'El agua no sube sola. Algo la aguanta.')
    ] },
    { x: 2, y: 7, w: 18, h: 3, bandera: 'ver-molino', checkpoint: 'desde-molino', dialogo: [
      dice('solar', 'La rueda, quieta. Y la puerta, llena de cera.'),
      dice('lunar', 'Avispas.', 'miedo'),
      dice('lunar', 'Entramos juntas, ¿vale?', 'miedo'),
      dice('solar', 'Siempre.', 'sonrisa')
    ] },
    { x: 9, y: 5, w: 2, h: .7, salida: { nivel: 'molino', entrada: 'inicio' } }
  ],
  // El caz: seco mientras la rueda calla. Cuando vuelve la piedra cantora, el agua baja desde la rueda (`desde`,
  // la casilla bajo la pala) hasta la acequia. `rueda`: el eje, para el volumen de su canción.
  cauce: { objeto: 'piedra-cantora', bandera: 'agua:molino', desde: [13, 5], rueda: [13.3, 4] },
  // La acequia crecida delante del patio: una mata de juncos (J) le tapa la salida y el agua cubre la orilla (r).
  // Solo Lunar llega de un salto a la pasarela (D), pegada a los juncos; al cortarlos el agua se va y la orilla
  // queda en arena. Entonces la acequia vuelve a ser estrecha y el tronco de Solar ya hace de puente.
  // `ya`: en partidas que ya pasaron de aquí (de antes de la crecida), la acequia está baja.
  crecida: { bandera: 'agua:acequia', ya: 'disp:ver-molino', suelo: 'arena' },
  // Al llegar a la acequia, la cámara sube para que se vea el molino al otro lado del agua (la rana sigue en
  // pantalla). `mira`: hacia dónde; `peso`: cuánto; entra poco a poco desde abajo (`rampa` casillas).
  miradores: [{ x: 1, y: 11.5, w: 20, h: 9, mira: [12.5, 5], peso: .38, rampa: 3 }],
  // La vuelta al patio tras la piedra cantora: se juega unos segundos, sin bichos, hasta llegar al agua de la
  // acequia. Allí espera la Abuela Carpa; después, el epílogo. La Avispa bebe del canal, como todas.
  final: {
    requiere: 'cofre:piedra-cantora', hecho: 'visto:epilogo', carpa: [8, 12], avispa: [14.9, 3.7],
    zona: { x: 1, y: 10.4, w: 20, h: 26 }, espera: 40,
    dialogo: [
      calla(900, false, { carpa: 'ironica' }),
      dice('carpa', 'Suena un poco desafinada… como yo.', 'ironica'),
      dice('carpa', 'Tres noches me costó pedir ayuda. A mi edad, el orgullo pesa más que las escamas.', 'ironica'),
      dice('carpa', 'Las raíces tampoco cantan. Id vosotras delante.| Yo ya no llego tan lejos.', 'triste')
    ]
  },
  alEntrar: [
    dice('lunar', '¿Lo oyes?'),
    calla(900),
    dice('solar', 'No oigo nada.'),
    dice('lunar', 'Eso. Tres noches sin la rueda.', 'pensativa'),
    dice('solar', 'Y tres noches sin que vuelvan los renacuajos. Vamos.', 'firme')
  ]
};

// ───────────────────────── Bajo el Molino ─────────────────────────
const MOLINO = [
  '####################', //  0
  '#____F_______F_____#', //  1  la sala de la rueda (jefe)
  '#__________________#', //  2
  '#___H____Z_____H___#', //  3
  '#__________________#', //  4
  '#________J_________#', //  5
  '#__________________#', //  6
  '#__O____________O__#', //  7
  '#__________________#', //  8
  '#__________________#', //  9
  '#########X_#########', // 10  puerta de la sala (se cierra con el jefe)
  '####V____56____V####', // 11  antesala
  '####_r__________####', // 12
  '####V___________####', // 13
  '#~~~~~~~~==~~~~~~~~#', // 14  el caz del molino: tres de ancho
  '#~~~~~~~~==~~~~~~~~#', // 15
  '#~~~~~~~~==~~~~~~~~#', // 16
  '#__________________#', // 17
  '#___G___________V__#', // 18  losa del puente: un bloque encima la deja fija
  '#__________________#', // 19
  '#_______b______e___#', // 20
  '#__________________#', // 21
  '#__E_______O____e__#', // 22  el escudo de Solar
  '#_F________________#', // 23
  '#########K_#########', // 24  cerradura
  '#__________________#', // 25
  '#_R___________H_u__#', // 26
  '#____~~~~~~~~~~____#', // 27  el estanque de la llave
  '#____~~~~~~~~p~____#', // 28
  '#____~~~~~_C~~~____#', // 29
  '#____~~~n~~~~~~____#', // 30
  '#____~~~~~~~~~~____#', // 31
  '#___V__________M___#', // 32
  '#########D_#########', // 33  puerta de las dos losas
  '#__________________#', // 34
  '#__________________#', // 35
  '#__P____M______Q___#', // 36  una losa para cada rana
  '#__________________#', // 37
  '#V____________uV__F#', // 38
  '#_____S____________#', // 39
  '#________12________#', // 40
  '#__________________#', // 41
  '#########__#########'  // 42  salida a la orilla
];

const molino = {
  nombre: 'Bajo el Molino',
  musica: 'molino',
  oscuro: true,
  mapa: MOLINO,
  leyenda: {
    '1': { suelo: 'piedra' }, '2': { suelo: 'piedra' }, '5': { suelo: 'piedra' }, '6': { suelo: 'piedra' },
    P: { suelo: 'piedra', cosa: { tipo: 'placa', grupo: 'dos-losas' } },
    Q: { suelo: 'piedra', cosa: { tipo: 'placa', grupo: 'dos-losas', pesada: true } },
    D: { suelo: 'piedra', cosa: { tipo: 'puerta', grupo: 'dos-losas', w: 2 } },
    C: { suelo: 'piedra', cosa: { tipo: 'cofre', bandera: 'llave-estanque', contiene: 'llave', texto: 'Una llave pequeña, con olor a cera. Abre una puerta de esta mazmorra.' } },
    K: { suelo: 'piedra', cosa: { tipo: 'cerradura', bandera: 'sala-escudo', w: 2, sinLlave: 'Cerrada con llave. ¿Habrá alguna en el estanque?' } },
    E: { suelo: 'piedra', cosa: { tipo: 'cofre', bandera: 'escudo', contiene: 'escudo', texto: '¡El ESCUDO DE CORTEZA! Solar: mantén HABILIDAD para cubrirte. Para golpes de frente… y devuelve lo que te lancen.' } },
    G: { suelo: 'piedra', cosa: { tipo: 'placa', grupo: 'puente-caz' } },
    '=': { suelo: 'agua', cosa: { tipo: 'puente', grupo: 'puente-caz' } },
    X: { suelo: 'piedra', cosa: { tipo: 'puerta', grupo: 'sala-rueda', w: 2 } },
    J: { suelo: 'piedra', cosa: { tipo: 'jefe' } },
    Z: { suelo: 'piedra', cosa: { tipo: 'cofre', bandera: 'piedra-cantora', contiene: 'piedra-cantora', oculto: 'jefe:molino',
      vuelta: { nivel: 'orilla', entrada: 'desde-molino' },
      texto: 'La PIEDRA CANTORA. Estaba fría. Al tocarla, vuelve a vibrar.',
      despues: [
        calla(1400, true, { lunar: 'pensativa' }),
        dice('lunar', 'Mitad y mitad, ¿no? Yo creo que me tocó un poco más.', 'picara'),
        dice('solar', 'Lo sé.', 'sonrisa')
      ] } },
    R: { suelo: 'piedra', cosa: { tipo: 'renacuajo', bandera: 'pecas', texto: [
      dice('pecas', '¡Las ranas del Eclipse! Que conste que no estaba asustado.'),
      dice('lunar', 'Temblabas.', 'picara'),
      dice('pecas', 'Hacía frío.'),
      dice('solar', '¿Y Bruma?', 'preocupada'),
      calla(1000, false, { pecas: 'culpa' }),
      dice('pecas', '…Vine solo, para echarla yo. Bruma me siguió. A ella la encerró.', 'culpa'),
      dice('pecas', 'La llave se la llevó al estanque. Allí no llegamos.', 'culpa'),
      dice('lunar', 'Yo floto.', 'entusiasmo'),
      dice('solar', 'Y yo abro.', 'firme')
    ] } },
    r: { suelo: 'piedra', cosa: { tipo: 'renacuajo', bandera: 'bruma', texto: [
      dice('bruma', '_Está dentro. En la sala de la rueda._'),
      dice('lunar', '¿Qué? No te oigo.'),
      dice('bruma', '_…Que está dentro._'),
      dice('solar', 'Otra vez. Más despacio. No hay prisa.', 'sonrisa'),
      dice('bruma', 'Tres noches mirándola. Cuando baja en picado, se *clava* en el suelo. Un momento.', 'segura'),
      dice('bruma', 'Si entonces le caes encima, se marea. Y sus aguijones rebotan en la corteza.', 'segura'),
      dice('lunar', '¿Y eso no se lo has contado a nadie?'),
      dice('bruma', '_Nadie me lo había preguntado._')
    ] } },
    S: { suelo: 'piedra', cosa: { tipo: 'cartel', texto: [
      dice('cartel', '«Dos losas. Las pusimos así a propósito.» Firmado: las cuatro familias del molino.'),
      dice('cartel', 'Pulsa CAMBIAR para llevar a la otra. La que dejas se queda esperando.')
    ] } }
  },
  grupos: {
    'dos-losas': { aviso: 'La puerta se abre con un crujido.', dialogo: [
      calla(700, false, { solar: 'orgullo', lunar: 'picara' }),
      dice('solar', '…', 'orgullo'),
      dice('lunar', 'De nada.', 'picara'),
      dice('solar', 'No he dicho nada.', 'orgullo'),
      dice('lunar', 'Ya. Por eso.', 'pensativa')
    ] },
    'puente-caz': { fijo: false, aviso: 'El puente se tiende… mientras la losa siga pulsada.' },
    'sala-rueda': { abierto: true }
  },
  arena: {
    x: 10, y: 5, cierra: 'sala-rueda', premio: true, nombre: 'La Avispa del Molino',
    dialogo: [
      dice('avispa', '¿Quién entra en ^MI^ molino?'),
      dice('solar', 'El agua es de la charca.', 'firme'),
      dice('avispa', 'La charca se secó una vez. Yo estaba aquí. ¿Dónde estabais vosotras?', 'dolida'),
      calla(900, false, { solar: 'preocupada' }),
      dice('lunar', '…', 'pensativa'),
      dice('avispa', '^¡FUERA DE MI AGUA!^')
    ],
    dialogoFin: [
      arrepentida('Bzz… Ya está. Ya.'),
      arrepentida('El verano pasado el canal se secó. Mis hermanas no llegaron al otoño.', { musica: 'calla' }),
      arrepentida('Oí una voz que brillaba. Dijo que si el agua era mía, no volvería a faltarme.'),
      dice('lunar', 'Una voz que brilla…', 'pensativa'),
      dice('solar', 'Bebe del canal. Como todas.'),
      calla(1200, true),
      arrepentida('Decidles a los renacuajos que…'),
      dice('solar', 'Se lo diremos.', 'preocupada'),
      dice('lunar', 'Solar. Detrás de la rueda brilla algo.')
    ]
  },
  entradas: {
    inicio: { solar: en(MOLINO, '1'), lunar: en(MOLINO, '2'), cara: 'espalda' },
    antesala: { solar: en(MOLINO, '5'), lunar: en(MOLINO, '6'), cara: 'frente' }
  },
  disparadores: [
    { x: 2, y: 35.6, w: 3, h: 1.8, bandera: 'losa-sola', aviso: 'Una losa sola no basta. Pulsa CAMBIAR y lleva a la otra rana a la otra losa.' },
    { x: 1, y: 17, w: 18, h: 1, bandera: 'ver-caz', dialogo: [
      dice('lunar', 'Lo salto… No. Tres de ancho.', 'pensativa'),
      dice('solar', 'Y yo no floto.'),
      calla(1000),
      dice('lunar', 'Ese bloque. ¿Cuánto crees que pesa?', 'picara'),
      dice('solar', 'Más que tú. Déjamelo a mí.', 'sonrisa')
    ] },
    { x: 9, y: 14.3, w: 2, h: 1.4, bandera: 'cruza-caz', requiere: 'grupo:puente-caz' },
    { x: 4, y: 11, w: 12, h: 3, bandera: 'antesala', checkpoint: 'antesala', dialogo: [
      dice('lunar', 'Se oye zumbar al otro lado… ¿Y si no podemos?', 'miedo'),
      dice('solar', 'Entonces volvemos. Las veces que haga falta.', 'firme'),
      dice('solar', 'Entra tú primero, si quieres.', 'sonrisa'),
      calla(1100, false, { lunar: 'pensativa' }),
      dice('lunar', '…Segunda. Por esta vez.', 'pensativa')
    ] },
    { x: 1, y: 7.6, w: 18, h: 1.4, jefe: true },
    { x: 9, y: 42.2, w: 2, h: .8, salida: { nivel: 'orilla', entrada: 'desde-molino' } }
  ],
  alEntrar: [
    dice('solar', 'Huele a cera. Y a algo peor.'),
    dice('lunar', '¿A qué?'),
    dice('solar', 'A alguien que lleva mucho tiempo asustado.', 'preocupada'),
    calla(800),
    dice('solar', 'Una puerta. Aparta, déjamelo a mí.', 'firme'),
    dice('lunar', 'No tiene picaporte, Solar. Mira el suelo: dos losas.', 'picara'),
    dice('solar', 'Pues piso las dos.', 'orgullo'),
    dice('lunar', 'Claro. A la vez. Tú sola.', 'picara')
  ]
};

export const CAPITULO_1 = { orilla, molino };
export const NIVELES = CAPITULO_1;
