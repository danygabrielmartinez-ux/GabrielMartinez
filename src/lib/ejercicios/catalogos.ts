/**
 * Textos y valores de los selectores del Diseñador de Ejercicios.
 * Cambiar un texto acá lo cambia en toda la pestaña.
 */
import type { EspacioPreset, Fase, MdDia, Nivel, Pechera } from './types';

export const MD_INFO: Record<MdDia, { label: string; desc: string; color: string }> = {
  'MD+1': { label: 'MD+1', desc: 'Recuperación', color: '#39FF14' },
  'MD-4': { label: 'MD-4', desc: 'Fuerza / tensión', color: '#FF2A85' },
  'MD-3': { label: 'MD-3', desc: 'Duración / espacio grande', color: '#FFB020' },
  'MD-2': { label: 'MD-2', desc: 'Velocidad / activación', color: '#00F0FF' },
  'MD-1': { label: 'MD-1', desc: 'Puesta a punto', color: '#B57BFF' },
};

export const FASE_INFO: Record<Fase, string> = {
  inicio: 'Inicio desde arco propio',
  progresion: 'Progresión / creación',
  finalizacion: 'Finalización',
  transicion_ad: 'Transición ataque-defensa',
  org_defensiva: 'Organización defensiva',
  transicion_da: 'Transición defensa-ataque',
  pelota_parada: 'Pelota parada',
};

export const NIVEL_INFO: Record<Nivel, { label: string; ejemplo: string }> = {
  juveniles: { label: 'Juveniles', ejemplo: 'Sexta División, Reserva…' },
  primera: { label: 'Primera / Ascenso', ejemplo: 'Primera División, Primera Nacional…' },
  amateur: { label: 'Amateur', ejemplo: 'Liga local, veteranos…' },
};

export const ESPACIO_INFO: Record<EspacioPreset, { label: string; largo: number; ancho: number }> = {
  completa: { label: 'Cancha completa', largo: 105, ancho: 68 },
  media: { label: 'Media cancha', largo: 52.5, ancho: 68 },
  cuarto: { label: 'Cuarto de cancha', largo: 52.5, ancho: 34 },
  reducido: { label: 'Reducido', largo: 30, ancho: 20 },
  personalizado: { label: 'A medida', largo: 40, ancho: 30 },
};

export const PECHERA_COLOR: Record<Pechera, string> = {
  naranja: '#FF8A1F',
  amarillo: '#F5E642',
  azul: '#3B82F6',
  verde: '#39FF14',
  rojo: '#FF3B3B',
  blanco: '#FAFAFA',
};

export const COMODIN_COLOR = '#B57BFF';

export const SISTEMAS_REFERENCIA = [
  '4-3-3', '4-4-2', '4-3-1-2', '4-2-3-1', '4-2-2-2',
  '3-5-2', '3-4-3', '3-4-1-2', '3-4-2-1', '3-3-1-3',
];

/** Rangos para el filtro de cantidad de jugadores. */
export const RANGOS_JUGADORES = [
  { id: 'hasta8', label: 'Hasta 8', min: 0, max: 8 },
  { id: '9a14', label: '9 a 14', min: 9, max: 14 },
  { id: '15a20', label: '15 a 20', min: 15, max: 20 },
  { id: '21mas', label: '21 o más', min: 21, max: 999 },
] as const;
