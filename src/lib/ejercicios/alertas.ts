/**
 * Alertas de carga: comparan la tarea con los criterios del día (metodologia.ts)
 * y proponen un ajuste que se aplica con un clic.
 */
import { m2PorJugador, reparto } from './biblioteca';
import { METODOLOGIA, enRango, fmtRango, fmtSeg } from './metodologia';
import { duracionSeg } from './motor';
import type { ConfigEjercicio, Ejercicio } from './types';

export type Nivel = 'peligro' | 'aviso' | 'info';

export interface Alerta {
  id: string;
  nivel: Nivel;
  texto: string;
  /** Texto del botón y cambio propuesto (opcional). */
  arreglo?: { etiqueta: string; aplicar: (e: Ejercicio) => Ejercicio };
}

const conConfig = (e: Ejercicio, patch: Partial<ConfigEjercicio>): Ejercicio => ({ ...e, config: { ...e.config, ...patch } });

/** Medidas (proporción ~4:3 respetada) para lograr cierta densidad. */
function medidasPara(c: ConfigEjercicio, m2: number) {
  const area = m2 * Math.max(1, c.jugadores.campo);
  const prop = c.espacio.largo / Math.max(1, c.espacio.ancho) || 4 / 3;
  const ancho = Math.round(Math.sqrt(area / prop));
  const largo = Math.round(ancho * prop);
  return { largo: Math.min(120, Math.max(5, largo)), ancho: Math.min(90, Math.max(5, ancho)) };
}

export function alertasDe(e: Ejercicio): Alerta[] {
  const c = e.config, m = METODOLOGIA[c.md], out: Alerta[] = [];
  const m2 = m2PorJugador(c);

  // densidad
  if (m2 > 0 && !enRango(m2, m.m2PorJugador)) {
    const chico = m2 < m.m2PorJugador[0];
    const objetivo = chico ? m.m2PorJugador[0] : m.m2PorJugador[1];
    const md = medidasPara(c, objetivo);
    const lejos = chico ? m2 < m.m2PorJugador[0] * 0.6 : m2 > m.m2PorJugador[1] * 1.5;
    out.push({
      id: 'm2',
      nivel: lejos ? 'peligro' : 'aviso',
      texto: `${Math.round(m2)} m²/jugador ${chico ? 'es poco' : 'es mucho'} para ${c.md} (${m.nombre.toLowerCase()}): lo recomendado es ${fmtRango(m.m2PorJugador, ' m²')}.` +
        (chico ? ' Más densidad = más contactos y tensión.' : ' Menos densidad = más carrera y menos duelos.'),
      arreglo: { etiqueta: `Ajustar a ${md.largo}×${md.ancho} m`, aplicar: (x) => conConfig(x, { espacio: { preset: 'personalizado', ...md } }) },
    });
  }

  // RPE
  if (!enRango(c.rpeObjetivo, m.rpe)) {
    const alto = c.rpeObjetivo > m.rpe[1];
    const v = alto ? m.rpe[1] : m.rpe[0];
    out.push({
      id: 'rpe',
      nivel: alto && (c.md === 'MD-1' || c.md === 'MD+1') ? 'peligro' : 'aviso',
      texto: `RPE ${c.rpeObjetivo} ${alto ? 'alto' : 'bajo'} para ${c.md}: lo recomendado es ${fmtRango(m.rpe)}.` +
        (alto && c.md === 'MD-1' ? ' Riesgo de llegar fatigados al partido.' : alto && c.md === 'MD+1' ? ' El día después del partido es para recuperar.' : ''),
      arreglo: { etiqueta: `Usar RPE ${v}`, aplicar: (x) => conConfig(x, { rpeObjetivo: v }) },
    });
  }

  // volumen
  if (!enRango(c.volumenMin, m.volumenMin)) {
    const alto = c.volumenMin > m.volumenMin[1];
    const v = alto ? m.volumenMin[1] : m.volumenMin[0];
    out.push({
      id: 'vol',
      nivel: alto && c.md === 'MD-1' ? 'peligro' : 'aviso',
      texto: `${c.volumenMin} min es ${alto ? 'mucho' : 'poco'} volumen para ${c.md}: lo recomendado es ${fmtRango(m.volumenMin, ' min')}.`,
      arreglo: { etiqueta: `Usar ${v} min`, aplicar: (x) => conConfig(x, { volumenMin: v }) },
    });
  }

  // estructura (si ya se generó y luego se editó a mano o cambió el día)
  const s = e.estructura;
  if (s) {
    if (s.series > 1 && !enRango(s.pausaSeg / Math.max(1, s.trabajoSeg), [m.relacionPausa[0] * 0.75, m.relacionPausa[1] * 1.35])) {
      out.push({
        id: 'pausa', nivel: 'aviso',
        texto: `Relación trabajo:pausa ${fmtSeg(s.trabajoSeg)} : ${fmtSeg(s.pausaSeg)} no coincide con ${c.md} (${m.objetivoFisico.split(':')[0].toLowerCase()}). Volvé a generar para recalcularla.`,
      });
    }
    const dur = Math.round(duracionSeg(s) / 60);
    if (Math.abs(dur - c.volumenMin) > Math.max(3, c.volumenMin * 0.2)) {
      out.push({ id: 'dur', nivel: 'info', texto: `La estructura dura ${dur} min y el volumen indicado es ${c.volumenMin} min. Volvé a generar para cuadrarlos.` });
    }
  }

  // carga total del día
  const ua = c.rpeObjetivo * c.volumenMin;
  const maxUA = m.rpe[1] * m.volumenMin[1];
  if (ua > maxUA) {
    out.push({ id: 'ua', nivel: c.md === 'MD-1' || c.md === 'MD+1' ? 'peligro' : 'aviso', texto: `Carga de ${ua} UA: supera el máximo razonable de una tarea de ${c.md} (${maxUA} UA).` });
  }

  // jugadores / organización
  const rep = reparto(c);
  if (rep.sobran > 0) {
    out.push({
      id: 'impar', nivel: 'info',
      texto: `Sobran ${rep.sobran} jugador${rep.sobran > 1 ? 'es' : ''} para equipos parejos.`,
      arreglo: { etiqueta: rep.sobran > 1 ? `Usar ${rep.sobran} comodines` : 'Usar como comodín', aplicar: (x) => conConfig(x, { comodines: x.config.comodines + rep.sobran }) },
    });
  }
  if (c.md === 'MD-4' && rep.porEquipo > 7) {
    out.push({ id: 'md4n', nivel: 'info', texto: `En MD-4 conviene grupos chicos (hasta 7 por equipo) para multiplicar duelos: probá 3 equipos o espacios en paralelo.` });
  }
  if (c.md === 'MD-3' && c.jugadores.campo < 14) {
    out.push({ id: 'md3n', nivel: 'info', texto: `MD-3 busca situaciones próximas al partido: con ${c.jugadores.campo} jugadores de campo el espacio grande queda poco ocupado.` });
  }
  if ((c.fase === 'finalizacion' || c.fase === 'inicio') && c.material.arcos.grandes === 0 && c.material.arcos.mini === 0) {
    out.push({
      id: 'arco', nivel: 'aviso', texto: 'Esta fase necesita arcos y no hay ninguno cargado en el material.',
      arreglo: { etiqueta: 'Agregar 2 arcos grandes', aplicar: (x) => conConfig(x, { material: { ...x.config.material, arcos: { ...x.config.material.arcos, grandes: 2 } } }) },
    });
  }
  if (c.material.arcos.grandes > 0 && c.jugadores.arqueros === 0) {
    out.push({ id: 'arq', nivel: 'info', texto: 'Hay arcos grandes pero ningún arquero cargado.' });
  }

  const orden: Record<Nivel, number> = { peligro: 0, aviso: 1, info: 2 };
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}
