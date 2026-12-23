/**
 * Constructor de sesión: Activación → Principal → Reducido → Vuelta a la calma,
 * con tiempo total, carga (UA = RPE × minutos) y alertas según el día del microciclo.
 */
import { uid } from '../geometry';
import { SESION_MD, METODOLOGIA, enRango, fmtRango } from './metodologia';
import { MD_DIAS, type BloqueSesion, type Ejercicio, type MdDia, type RolBloque, type Sesion } from './types';

export const ROLES_BLOQUE: RolBloque[] = ['activacion', 'principal', 'reducido', 'vuelta_calma'];

export const ROL_INFO: Record<RolBloque, { label: string; color: string; ayuda: string }> = {
  activacion: { label: 'Activación', color: '#39FF14', ayuda: 'Movilidad, coordinación, rondos' },
  principal: { label: 'Principal', color: '#FF2A85', ayuda: 'El ejercicio central del día' },
  reducido: { label: 'Reducido / complementario', color: '#FFB020', ayuda: 'Juego reducido, finalización o ABP' },
  vuelta_calma: { label: 'Vuelta a la calma', color: '#00F0FF', ayuda: 'Trote suave, estiramientos, charla' },
};

export const bloqueLibre = (rol: RolBloque, texto = '', minutos = 10, rpe = 3): BloqueSesion =>
  ({ id: 'b_' + uid(), rol, ejercicioId: null, texto, minutos, rpe });

export const bloqueEjercicio = (rol: RolBloque, e: Ejercicio): BloqueSesion =>
  ({ id: 'b_' + uid(), rol, ejercicioId: e.id, minutos: e.config.volumenMin, rpe: e.config.rpeObjetivo });

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function nuevaSesion(md: MdDia = 'MD-3'): Sesion {
  const rpeAct = md === 'MD+1' ? 2 : 4;
  return {
    id: 'se_' + uid(),
    titulo: '',
    fecha: hoy(),
    md,
    bloques: [
      bloqueLibre('activacion', 'Movilidad articular, activación y rondo', 15, rpeAct),
      bloqueLibre('vuelta_calma', 'Trote suave y estiramientos', 10, 2),
    ],
    actualizadoEl: new Date().toISOString(),
  };
}

export const tituloSesion = (s: Sesion) => s.titulo.trim() || `Sesión ${s.md} · ${fmtFecha(s.fecha)}`;

export function fmtFecha(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  if (!a || !m || !d) return iso;
  const dias = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  return `${dias[new Date(a, m - 1, d).getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** RPE efectivo del bloque: el del ejercicio si está vinculado, si no el propio. */
export function rpeBloque(b: BloqueSesion, ejercicios: Ejercicio[]): number {
  const e = b.ejercicioId ? ejercicios.find((x) => x.id === b.ejercicioId) : null;
  return e ? e.config.rpeObjetivo : b.rpe;
}

/** Bloques ordenados por rol (Activación → … → Vuelta a la calma), respetando el orden dentro de cada rol. */
export const ordenados = (s: Sesion) => ROLES_BLOQUE.flatMap((r) => s.bloques.filter((b) => b.rol === r));

export function totales(s: Sesion, ejercicios: Ejercicio[]) {
  let minutos = 0, ua = 0;
  for (const b of s.bloques) { minutos += b.minutos; ua += b.minutos * rpeBloque(b, ejercicios); }
  return { minutos, ua, rpeMedio: minutos ? ua / minutos : 0 };
}

export interface AlertaSesion { nivel: 'peligro' | 'aviso' | 'info'; texto: string }

export function alertasSesion(s: Sesion, ejercicios: Ejercicio[]): AlertaSesion[] {
  const out: AlertaSesion[] = [];
  const ref = SESION_MD[s.md], m = METODOLOGIA[s.md];
  const t = totales(s, ejercicios);
  if (!s.bloques.some((b) => b.rol === 'principal')) out.push({ nivel: 'aviso', texto: 'Falta el bloque principal: es el corazón de la sesión.' });
  if (t.minutos && !enRango(t.minutos, ref.minutos))
    out.push({ nivel: 'aviso', texto: `${t.minutos} min totales: para ${s.md} lo habitual es ${fmtRango(ref.minutos, ' min')}.` });
  if (t.ua > ref.ua[1])
    out.push({ nivel: s.md === 'MD-1' || s.md === 'MD+1' ? 'peligro' : 'aviso', texto: `Carga de ${Math.round(t.ua)} UA: supera lo recomendado para ${s.md} (${fmtRango(ref.ua, ' UA')}).` });
  else if (t.ua && t.ua < ref.ua[0] && s.bloques.some((b) => b.rol === 'principal'))
    out.push({ nivel: 'info', texto: `Carga de ${Math.round(t.ua)} UA: queda por debajo de lo habitual para ${s.md} (${fmtRango(ref.ua, ' UA')}).` });
  for (const b of s.bloques) {
    if (!b.ejercicioId) continue;
    const e = ejercicios.find((x) => x.id === b.ejercicioId);
    if (!e) out.push({ nivel: 'aviso', texto: 'Un bloque apunta a un ejercicio que ya no está en la biblioteca.' });
    else if (e.config.md !== s.md && (b.rol === 'principal' || b.rol === 'reducido'))
      out.push({ nivel: 'aviso', texto: `«${e.titulo || 'Ejercicio'}» está pensado para ${e.config.md}, pero la sesión es ${s.md} (${m.nombre.toLowerCase()}).` });
  }
  return out;
}

export function sanitizeSesiones(raw: unknown): Sesion[] {
  if (!Array.isArray(raw)) return [];
  const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
  const num = (v: unknown, d: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : d);
  return raw
    .filter((s) => s && typeof s === 'object' && typeof s.id === 'string')
    .map((s) => ({
      id: s.id,
      titulo: str(s.titulo),
      fecha: str(s.fecha, hoy()),
      md: (MD_DIAS as readonly string[]).includes(s.md) ? s.md : 'MD-3',
      notas: str(s.notas),
      actualizadoEl: str(s.actualizadoEl),
      bloques: (Array.isArray(s.bloques) ? s.bloques : [])
        .filter((b: BloqueSesion) => b && ROLES_BLOQUE.includes(b.rol))
        .map((b: BloqueSesion) => ({
          id: str(b.id, 'b_' + uid()),
          rol: b.rol,
          ejercicioId: typeof b.ejercicioId === 'string' ? b.ejercicioId : null,
          texto: str(b.texto),
          minutos: num(b.minutos, 10, 1, 240),
          rpe: num(b.rpe, 4, 1, 10),
        })),
    }));
}
