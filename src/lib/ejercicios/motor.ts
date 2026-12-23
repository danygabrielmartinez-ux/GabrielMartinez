/**
 * Motor de diseño: arma una tarea coherente a partir de la configuración.
 * Es determinista (mismos datos → mismo ejercicio) y funciona sin internet.
 *
 * Zonas: la superficie de la tarea se divide en 4 × 4 (Z1–Z16), igual que las pizarras del
 * plan de partido: columnas a lo largo (Z1–Z4 cerca de nuestro arco → Z13–Z16 cerca del rival),
 * filas a lo ancho (la fila de arriba y la de abajo son los carriles exteriores).
 */
import { uid } from '../geometry';
import { FASE_INFO } from './catalogos';
import { m2PorJugador, reparto } from './biblioteca';
import { METODOLOGIA, medio } from './metodologia';
import type { ConfigEjercicio, Consignas, Ejercicio, Estructura, Fase, Regla, TipoRegla } from './types';

// ── roles de referencia por sistema ───────────────────────────────────────

interface Roles { amplitud: string; apoyo: string; entreLineas: string; punta: string }

const ROLES: Record<string, Roles> = {
  '4-3-3': { amplitud: 'los extremos', apoyo: 'el pivote', entreLineas: 'los interiores', punta: 'el 9' },
  '4-4-2': { amplitud: 'los volantes por afuera', apoyo: 'el doble 5', entreLineas: 'el delantero que baja', punta: 'los dos delanteros' },
  '4-3-1-2': { amplitud: 'los laterales', apoyo: 'el volante central', entreLineas: 'el enganche', punta: 'los dos delanteros' },
  '4-2-3-1': { amplitud: 'los extremos', apoyo: 'el doble pivote', entreLineas: 'el mediapunta', punta: 'el 9' },
  '4-2-2-2': { amplitud: 'los laterales', apoyo: 'el doble pivote', entreLineas: 'los dos mediapuntas', punta: 'los dos delanteros' },
  '3-5-2': { amplitud: 'los carrileros', apoyo: 'el volante central', entreLineas: 'los interiores', punta: 'los dos delanteros' },
  '3-4-3': { amplitud: 'los carrileros', apoyo: 'el doble pivote', entreLineas: 'los extremos por dentro', punta: 'el 9' },
  '3-4-1-2': { amplitud: 'los carrileros', apoyo: 'el doble pivote', entreLineas: 'el enganche', punta: 'los dos delanteros' },
  '3-4-2-1': { amplitud: 'los carrileros', apoyo: 'el doble pivote', entreLineas: 'los dos mediapuntas', punta: 'el 9' },
  '3-3-1-3': { amplitud: 'los extremos', apoyo: 'el volante central', entreLineas: 'el enganche', punta: 'el 9' },
};
const rolesDe = (s: string): Roles => ROLES[s] ?? ROLES['4-3-3'];
const lineaDe = (s: string) => (s.startsWith('3') ? 'línea de 3' : s.startsWith('5') ? 'línea de 5' : 'línea de 4');

// ── estructura temporal ───────────────────────────────────────────────────

const r15 = (s: number) => Math.max(15, Math.round(s / 15) * 15);
const clampR = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, v));

export function estructuraPara(c: ConfigEjercicio): Estructura {
  const m = METODOLOGIA[c.md];
  const V = c.volumenMin * 60;
  let trabajo = r15(medio(m.trabajoSeg));
  const pausa = r15(clampR(trabajo * medio(m.relacionPausa), m.pausaSeg));
  const series = Math.max(1, Math.round(clampR(Math.round((V + pausa) / (trabajo + pausa)), m.series)));
  // ajusta el trabajo para que la tarea dure lo que pediste
  trabajo = r15(clampR((V - (series - 1) * pausa) / series, m.trabajoSeg));
  return { series, trabajoSeg: trabajo, pausaSeg: pausa, rotacion: rotacionPara(c) };
}

function rotacionPara(c: ConfigEjercicio): string {
  const partes: string[] = [];
  if (c.equipos >= 3) partes.push(`Rotan los ${c.equipos} equipos: juegan 2 y el otro hace de comodín externo; cambian en cada serie`);
  if (c.comodines > 0) partes.push(`${c.comodines === 1 ? 'El comodín rota' : 'Los comodines rotan'} en cada serie con jugadores del equipo que perdió`);
  if (c.jugadores.arqueros > 2) partes.push('Los arqueros se turnan por serie');
  if (!partes.length) partes.push('Mismos equipos todas las series; en la pausa, corrección grupal de 20″');
  return partes.join('. ') + '.';
}

// ── reglas de provocación (Constraints-Led Approach) ──────────────────────

const regla = (tipo: TipoRegla, texto: string, extra: Partial<Regla> = {}): Regla => ({ id: 'r_' + uid(), tipo, texto, ...extra });

function reglaNumerica(c: ConfigEjercicio): Regla {
  const { porEquipo: n } = reparto(c);
  const com = c.comodines;
  const arq = c.jugadores.arqueros ? ` + arqueros` : '';
  const ubic: Record<Fase, string> = {
    inicio: 'apoyo del equipo que sale (superioridad en la salida)',
    progresion: 'externos en las bandas y 1 interno entre líneas',
    finalizacion: 'externos que centran o descargan de cara',
    transicion_ad: 'siempre con el equipo que tiene la pelota',
    org_defensiva: 'con el equipo que ataca (el bloque defiende en inferioridad)',
    transicion_da: 'se suman al equipo que recupera',
    pelota_parada: 'sacadores y apoyo para la segunda jugada',
  };
  if (c.equipos >= 3) return regla('numerica', `${c.equipos} equipos de ${n}: juegan 2 contra 2${com ? ` + ${com} comodín${com > 1 ? 'es' : ''}` : ''}, el tercero espera como comodín externo${arq}`);
  return regla('numerica', `${n}v${n}${com ? ` + ${com} comodín${com > 1 ? 'es' : ''} (${ubic[c.fase]})` : ''}${arq}`);
}

function reglasDeFase(c: ConfigEjercicio): Regla[] {
  const R = rolesDe(c.sistema);
  switch (c.fase) {
    case 'inicio':
      return [
        regla('espacial', 'El arquero inicia siempre en corto dentro de Z1–Z4; prohibido el pelotazo hasta superar la primera línea de presión', { zonas: [1, 2, 3, 4] }),
        regla('espacial', 'Punto al conducir o pasar a un compañero que recibe dentro de Z9–Z12 (presión superada)', { zonas: [9, 10, 11, 12] }),
        regla('temporal', 'Si recuperan los que presionan: 8 s para finalizar', { segundos: 8 }),
      ];
    case 'progresion':
      return [
        regla('espacial', 'El punto vale solo si la pelota pasó por los dos carriles exteriores (cambio de orientación)', { zonas: [5, 9, 8, 12] }),
        regla('espacial', `Recibir de cara entre líneas (Z6–Z7 / Z10–Z11) vale doble: zona de ${R.entreLineas}`, { zonas: [6, 7, 10, 11] }),
        regla('temporal', 'Tras pérdida: 5 s de presión inmediata; si recuperan en ese tiempo, punto extra', { segundos: 5 }),
      ];
    case 'finalizacion':
      return [
        regla('espacial', 'Dentro de Z13–Z16 se remata en 1 o 2 toques', { zonas: [13, 14, 15, 16] }),
        regla('espacial', 'Centros solo desde los carriles exteriores (Z13 / Z16): atacar primer palo, punto penal y segundo palo', { zonas: [13, 16] }),
        regla('temporal', 'Desde que la pelota entra en Z13–Z16: 6 s para rematar', { segundos: 6 }),
      ];
    case 'transicion_ad':
      return [
        regla('temporal', 'Tras pérdida: 6 s para recuperar o cortar el avance; si no, el gol rival vale doble', { segundos: 6 }),
        regla('espacial', 'Durante la presión tras pérdida está prohibido retroceder detrás de Z9–Z12: se presiona hacia adelante', { zonas: [9, 10, 11, 12] }),
        regla('numerica', 'Al perder, el equipo que atacaba defiende con un jugador menos durante esos segundos (el último pasador queda afuera)'),
      ];
    case 'org_defensiva':
      return [
        regla('espacial', 'Bloque compacto: todos los defensores dentro de dos columnas de zonas seguidas', { zonas: [5, 6, 7, 8, 9, 10, 11, 12] }),
        regla('espacial', 'Prohibido que el rival reciba de cara en el pasillo interior Z6–Z7 (entre nuestras líneas)', { zonas: [6, 7] }),
        regla('temporal', `Recuperar en menos de 8 s desde que se orienta la presión = punto. Referencia ${c.sistema}: ${lineaDe(c.sistema)} y distancias cortas`, { segundos: 8 }),
      ];
    case 'transicion_da':
      return [
        regla('temporal', 'Tras recuperar: 8 s para finalizar', { segundos: 8 }),
        regla('espacial', 'El primer pase tras recuperar debe salir de la zona donde se recuperó (hacia adelante o al lado débil)'),
        regla('numerica', 'Al recuperar se suma un comodín atacante: contraataque en superioridad'),
      ];
    case 'pelota_parada':
      return [
        regla('espacial', 'Bloqueos y movimientos de ataque en Z14–Z15; rechace y segunda jugada en Z10–Z11', { zonas: [14, 15, 10, 11] }),
        regla('temporal', 'Tras el rechace: 6 s para la segunda jugada', { segundos: 6 }),
        regla('numerica', 'Se repite el balón parado tras cada acción alternando lanzador y lado'),
      ];
  }
}

function reglaToques(c: ConfigEjercicio): Regla {
  if (c.md === 'MD+1' || c.md === 'MD-4') return regla('toques', METODOLOGIA[c.md].toques);
  const t: Record<ConfigEjercicio['nivel'], { texto: string; toques: number }> = {
    juveniles: { texto: 'Equipos a 3 toques; comodines a 2 toques', toques: 3 },
    primera: { texto: 'Equipos a 2 toques en campo propio y libres en campo rival; comodines a 1–2 toques', toques: 2 },
    amateur: { texto: 'Equipos con toques libres; comodines a 2 toques', toques: 2 },
  };
  return regla('toques', t[c.nivel].texto, { toques: t[c.nivel].toques });
}

function reglaDelDia(c: ConfigEjercicio): Regla {
  const m = METODOLOGIA[c.md];
  const tipo: Record<ConfigEjercicio['md'], TipoRegla> = { 'MD+1': 'numerica', 'MD-4': 'numerica', 'MD-3': 'espacial', 'MD-2': 'temporal', 'MD-1': 'temporal' };
  const extra = c.md === 'MD-2' ? { segundos: 10 } : {};
  const texto = c.md === 'MD-2' ? 'Cada acción se corta a los 10 s: velocidad antes que posesión' : m.claves[0];
  return regla(tipo[c.md], `${c.md} · ${texto}`, extra);
}

function reglaSistema(c: ConfigEjercicio): Regla | null {
  const R = rolesDe(c.sistema);
  if (c.fase === 'org_defensiva' || c.fase === 'transicion_ad' || c.fase === 'pelota_parada') return null;
  return regla('espacial', `Alturas del ${c.sistema}: ${R.amplitud} fijan la amplitud, ${R.apoyo} da apoyo de frente y ${R.entreLineas} ocupan el espacio entre líneas`);
}

// ── consignas del entrenador ──────────────────────────────────────────────

const CONSIGNAS: Record<Fase, Consignas> = {
  inicio: {
    observar: ['Perfil abierto del central al recibir', 'Arquero participando como jugador más', 'Hombre libre encontrado en 2–3 pases'],
    intervenir: ['Si sacan en largo antes de atraer la presión', 'Si dos jugadores ocupan la misma línea de pase'],
    frases: ['¡Abrite, perfilate!', '¡Atraé y soltá!', '¡Uno más, salimos!', '¡Tranquilo, arquero!'],
  },
  progresion: {
    observar: ['Cambios de orientación tras atraer por un carril', 'Recepciones de cara entre líneas', 'Tercer hombre disponible'],
    intervenir: ['Si pierden 3 pelotas seguidas por el mismo carril', 'Si la circulación es lenta y sin intención de progresar'],
    frases: ['¡Atraé y cambiá!', '¡Entre líneas, de cara!', '¡Tercer hombre!', '¡Amplitud, abrí la cancha!'],
  },
  finalizacion: {
    observar: ['Ocupación del área: primer palo, segundo palo y punto penal', 'Remates de primera dentro de Z13–Z16', 'Llegada de la segunda línea al rechace'],
    intervenir: ['Si llegan menos de 3 jugadores al área en el centro', 'Si rematan con ventaja de pase mejor'],
    frases: ['¡Atacá el primer palo!', '¡De primera!', '¡Llegá de frente!', '¡Rechace, rechace!'],
  },
  transicion_ad: {
    observar: ['Reacción en menos de 2 s tras la pérdida', 'El más cercano presiona y los demás cierran líneas de pase', 'Falta táctica inteligente cuando no se llega'],
    intervenir: ['Si se quedan lamentando la pérdida', 'Si presionan de a uno sin coberturas'],
    frases: ['¡Presión ya, 6 segundos!', '¡Cerrá adentro!', '¡Juntos, juntos!', '¡No se lamenta, se corre!'],
  },
  org_defensiva: {
    observar: ['Distancia corta entre líneas', 'Basculación al lado de la pelota', 'Orientar la presión hacia afuera'],
    intervenir: ['Si el rival recibe de cara entre nuestras líneas', 'Si el bloque se parte en dos'],
    frases: ['¡Achicá, achicá!', '¡Hacia afuera!', '¡Cerrá el pasillo interior!', '¡Corto, corto!'],
  },
  transicion_da: {
    observar: ['Primer pase hacia adelante tras recuperar', 'Desmarques de ruptura inmediatos', 'Finalizar antes de que el rival se reorganice'],
    intervenir: ['Si el primer pase es hacia atrás sin necesidad', 'Si nadie ataca el espacio a la espalda'],
    frases: ['¡Para adelante!', '¡Rompé, rompé!', '¡Rápido, que no se arman!', '¡Pisá el área!'],
  },
  pelota_parada: {
    observar: ['Bloqueos limpios y a tiempo', 'Ataque al lugar asignado (palo, penal, segundo palo)', 'Equilibrio de los que se quedan atrás'],
    intervenir: ['Si llegan todos al mismo tiempo y al mismo lugar', 'Si nadie queda cubriendo el contraataque'],
    frases: ['¡Bloqueo y salgo!', '¡Al primer palo!', '¡Dos atrás, equilibrio!', '¡Segunda jugada!'],
  },
};

const FRASE_DIA: Record<ConfigEjercicio['md'], string> = {
  'MD+1': '¡Suelto, sin forzar!',
  'MD-4': '¡Ganá el duelo!',
  'MD-3': '¡Sostené la intensidad!',
  'MD-2': '¡Rápido y al máximo!',
  'MD-1': '¡Corto y preciso!',
};

function consignasPara(c: ConfigEjercicio): Consignas {
  const base = CONSIGNAS[c.fase];
  const m = METODOLOGIA[c.md];
  return {
    observar: [...base.observar],
    intervenir: [...base.intervenir, `${c.md}: cortar si baja la intensidad buscada (${m.objetivoFisico.split(':')[0].toLowerCase()})`],
    frases: [...base.frases, FRASE_DIA[c.md]],
  };
}

// ── título y objetivo sugeridos ───────────────────────────────────────────

const OBJETIVOS: Record<Fase, string> = {
  inicio: 'Salir jugando desde el arco atrayendo la presión para encontrar al hombre libre',
  progresion: 'Atraer por un carril y progresar encontrando al hombre libre en el opuesto o entre líneas',
  finalizacion: 'Ocupar bien el área y finalizar rápido tras centro o pase filtrado',
  transicion_ad: 'Reaccionar a la pérdida con presión inmediata y coordinada',
  org_defensiva: 'Defender compactos, orientando la presión hacia afuera y cerrando el pasillo interior',
  transicion_da: 'Aprovechar la recuperación atacando rápido el espacio antes de que el rival se reorganice',
  pelota_parada: 'Automatizar los movimientos de la pelota parada y la segunda jugada',
};

export function tituloSugerido(c: ConfigEjercicio): string {
  const { porEquipo: n } = reparto(c);
  const m2 = m2PorJugador(c);
  const tipo = c.fase === 'finalizacion' ? 'Finalización'
    : c.fase === 'pelota_parada' ? 'Pelota parada'
    : m2 < 70 ? 'Juego reducido'
    : m2 < 160 ? 'Juego de posición'
    : 'Partido condicionado';
  const com = c.comodines ? `+${c.comodines}` : '';
  return `${tipo} ${n}v${n}${com} · ${FASE_INFO[c.fase]}`;
}

// ── generar ───────────────────────────────────────────────────────────────

/**
 * Genera (o vuelve a generar) estructura, reglas y consignas.
 * Si el título o el objetivo están vacíos, los completa; si ya los escribiste, los respeta.
 */
export function generar(e: Ejercicio): Ejercicio {
  const c = e.config;
  const reglas = [reglaNumerica(c), ...reglasDeFase(c), reglaToques(c), reglaDelDia(c)];
  const sis = reglaSistema(c);
  if (sis) reglas.push(sis);
  return {
    ...e,
    titulo: e.titulo.trim() ? e.titulo : tituloSugerido(c),
    objetivo: e.objetivo.trim() ? e.objetivo : OBJETIVOS[c.fase],
    estructura: estructuraPara(c),
    reglas,
    consignas: consignasPara(c),
    actualizadoEl: new Date().toISOString(),
  };
}

/** Duración real de la tarea según su estructura (trabajo + pausas entre series), en segundos. */
export const duracionSeg = (s: Estructura) => s.series * s.trabajoSeg + Math.max(0, s.series - 1) * s.pausaSeg;
