/**
 * Exportar: textos para WhatsApp (con el formato *negrita* / _cursiva_ de WhatsApp)
 * y datos comunes de la ficha imprimible.
 */
import { FASE_INFO, MD_INFO, NIVEL_INFO } from './catalogos';
import { m2PorJugador, reparto, tituloDe } from './biblioteca';
import { duracionSeg } from './motor';
import { fmtSeg } from './metodologia';
import { ROL_INFO, fmtFecha, ordenados, rpeBloque, tituloSesion, totales } from './sesiones';
import type { ConfigEjercicio, Ejercicio, Sesion } from './types';

export function textoMaterial(c: ConfigEjercicio): string[] {
  const m = c.material, pl = (n: number, s: string, p = s + 's') => `${n} ${n > 1 ? p : s}`;
  return [
    m.arcos.grandes ? pl(m.arcos.grandes, 'arco grande', 'arcos grandes') : '',
    m.arcos.mini ? pl(m.arcos.mini, 'miniarco') : '',
    m.conos ? pl(m.conos, 'cono') : '',
    m.vallas ? pl(m.vallas, 'valla') : '',
    m.picas ? pl(m.picas, 'pica') : '',
    m.pecheras.length ? `pecheras ${m.pecheras.join(', ')}` : '',
  ].filter(Boolean);
}

export const textoEstructura = (e: Ejercicio) =>
  e.estructura ? `${e.estructura.series} × ${fmtSeg(e.estructura.trabajoSeg)} / pausa ${fmtSeg(e.estructura.pausaSeg)} (total ${fmtSeg(duracionSeg(e.estructura))})` : `${e.config.volumenMin} min`;

/** Resumen de un ejercicio listo para pegar en el grupo de WhatsApp del cuerpo técnico. */
export function whatsappEjercicio(e: Ejercicio): string {
  const c = e.config;
  const l: string[] = [];
  l.push(`⚽ *${tituloDe(e)}*`);
  l.push(`${c.md} (${MD_INFO[c.md].desc}) · ${FASE_INFO[c.fase]}`);
  if (e.objetivo.trim()) l.push(`🎯 _${e.objetivo.trim()}_`);
  l.push('');
  l.push(`👥 ${reparto(c).texto}`);
  l.push(`📐 ${c.espacio.largo}×${c.espacio.ancho} m · ${Math.round(m2PorJugador(c))} m²/jugador`);
  l.push(`⏱ ${textoEstructura(e)}`);
  l.push(`🔥 RPE ${c.rpeObjetivo} · ${c.rpeObjetivo * c.volumenMin} UA`);
  const mat = textoMaterial(c);
  if (mat.length) l.push(`🧰 ${mat.join(', ')}`);
  if (e.reglas.length) {
    l.push('', '*Reglas*');
    e.reglas.forEach((r, i) => l.push(`${i + 1}. ${r.texto}`));
  }
  if (e.consignas.frases.length) {
    l.push('', '*Consignas*');
    e.consignas.frases.forEach((f) => l.push(`• ${f}`));
  }
  return l.join('\n');
}

/** Resumen de la sesión del día: bloques, tiempos y carga. */
export function whatsappSesion(s: Sesion, ejercicios: Ejercicio[]): string {
  const t = totales(s, ejercicios);
  const l: string[] = [];
  l.push(`📋 *${tituloSesion(s)}*`);
  l.push(`${fmtFecha(s.fecha)} · ${s.md} (${MD_INFO[s.md].desc})`);
  l.push(`⏱ ${t.minutos} min · 🔥 ${Math.round(t.ua)} UA (RPE medio ${t.rpeMedio.toFixed(1)})`);
  l.push('');
  for (const b of ordenados(s)) {
    const e = b.ejercicioId ? ejercicios.find((x) => x.id === b.ejercicioId) : null;
    const nombre = e ? tituloDe(e) : b.texto?.trim() || '—';
    l.push(`*${ROL_INFO[b.rol].label}* · ${b.minutos}′ · RPE ${rpeBloque(b, ejercicios)}`);
    l.push(`   ${nombre}${e ? ` (${reparto(e.config).texto}, ${e.config.espacio.largo}×${e.config.espacio.ancho} m)` : ''}`);
  }
  if (s.notas?.trim()) l.push('', `📝 ${s.notas.trim()}`);
  return l.join('\n');
}

/** Copia al portapapeles con alternativa para navegadores viejos o marcos sin permiso. */
export async function copiar(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* plan B */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

export const nivelTexto = (c: ConfigEjercicio) => NIVEL_INFO[c.nivel].label + (c.categoria ? ` · ${c.categoria}` : '');
