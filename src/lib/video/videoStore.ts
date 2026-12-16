/**
 * Persistencia del video-análisis (independiente de las pizarras).
 * El archivo de video NO se guarda (pesa cientos de MB): se guarda la calibración
 * asociada a ese video (nombre + tamaño), y se recupera al volver a abrir el mismo archivo.
 */
import type { OwnSystem, Pt } from '../types';

export interface Calibration {
  fieldL: number;
  fieldW: number;
  /** id del punto de referencia → posición en la imagen (0..1 relativo al ancho/alto del video) */
  points: Record<string, Pt>;
  updatedAt: string;
}

export interface VideoMeta {
  key: string;      // nombre|tamaño
  name: string;
  size: number;
  duration: number;
  width: number;
  height: number;
}

interface SystemVideos {
  videos: Record<string, { meta: VideoMeta; calibration: Calibration }>;
}

export interface VideoStoreData {
  schema: 'modelo-de-juego-video';
  version: 1;
  systems: Partial<Record<OwnSystem, SystemVideos>>;
}

const KEY = 'modelo-de-juego:video:v1';

export function loadVideoStore(): VideoStoreData {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d?.schema === 'modelo-de-juego-video' && d.systems) return d;
  } catch { /* noop */ }
  return { schema: 'modelo-de-juego-video', version: 1, systems: {} };
}

export function saveVideoStore(d: VideoStoreData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

export const videoKey = (f: File) => `${f.name}|${f.size}`;

export const emptyCalibration = (): Calibration => ({ fieldL: 105, fieldW: 68, points: {}, updatedAt: new Date().toISOString() });
