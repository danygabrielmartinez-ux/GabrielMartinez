/**
 * Seguimiento visual por plantilla (ZNCC en color) con predicción de velocidad.
 * Cada jugador tiene una "plantilla" (recorte RGB de su caja). En cada paso se busca,
 * alrededor de la posición predicha, el lugar del cuadro que más se parece a la plantilla.
 */

export interface Template {
  w: number;
  h: number;
  raw: Float32Array;   // RGB tal cual (para actualizar)
  zn: Float32Array;    // RGB centrado y normalizado (para comparar)
}

export interface TrackState {
  cx: number;          // centro de la caja (px del cuadro de trabajo)
  cy: number;
  vx: number;          // velocidad estimada (px por paso)
  vy: number;
  tpl: Template;
}

/** Recorte RGB centrado en (cx, cy). null si se sale del cuadro. */
export function readPatch(img: ImageData, cx: number, cy: number, w: number, h: number): Float32Array | null {
  const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
  if (x0 < 0 || y0 < 0 || x0 + w > img.width || y0 + h > img.height) return null;
  const out = new Float32Array(w * h * 3);
  const d = img.data, W = img.width;
  let o = 0;
  for (let y = 0; y < h; y++) {
    let i = ((y0 + y) * W + x0) * 4;
    for (let x = 0; x < w; x++, i += 4) {
      out[o++] = d[i];
      out[o++] = d[i + 1];
      out[o++] = d[i + 2];
    }
  }
  return out;
}

function normalize(raw: Float32Array): Float32Array {
  const n = raw.length;
  let s = 0;
  for (let i = 0; i < n; i++) s += raw[i];
  const m = s / n;
  let q = 0;
  const zn = new Float32Array(n);
  for (let i = 0; i < n; i++) { zn[i] = raw[i] - m; q += zn[i] * zn[i]; }
  const k = q > 1e-6 ? 1 / Math.sqrt(q) : 0;
  for (let i = 0; i < n; i++) zn[i] *= k;
  return zn;
}

export function makeTemplate(img: ImageData, cx: number, cy: number, w: number, h: number): Template | null {
  const raw = readPatch(img, cx, cy, w, h);
  return raw ? { w, h, raw, zn: normalize(raw) } : null;
}

/** Correlación cruzada normalizada (−1..1) de la plantilla centrada en (cx, cy). */
function score(img: ImageData, cx: number, cy: number, t: Template): number {
  const x0 = Math.round(cx - t.w / 2), y0 = Math.round(cy - t.h / 2);
  if (x0 < 0 || y0 < 0 || x0 + t.w > img.width || y0 + t.h > img.height) return -2;
  const d = img.data, W = img.width, zn = t.zn, n = t.w * t.h * 3;
  let s = 0, s2 = 0, st = 0, o = 0;
  for (let y = 0; y < t.h; y++) {
    let i = ((y0 + y) * W + x0) * 4;
    for (let x = 0; x < t.w; x++, i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      s += r + g + b;
      s2 += r * r + g * g + b * b;
      st += r * zn[o] + g * zn[o + 1] + b * zn[o + 2];
      o += 3;
    }
  }
  const varI = s2 - (s * s) / n;
  return varI > 1e-6 ? st / Math.sqrt(varI) : 0;
}

/**
 * Un paso de seguimiento. `radius` en px: cuánto puede haberse movido desde la predicción.
 * Devuelve la nueva posición y la confianza (0..1 aprox.).
 */
export function stepTrack(img: ImageData, st: TrackState, radius: number): { cx: number; cy: number; score: number } {
  const px = st.cx + st.vx, py = st.cy + st.vy;
  const R = Math.max(4, Math.round(radius));
  let best = -3, bx = px, by = py;
  // búsqueda gruesa (cada 2 px) y luego fina (±2 px)
  for (let dy = -R; dy <= R; dy += 2)
    for (let dx = -R; dx <= R; dx += 2) {
      const sc = score(img, px + dx, py + dy, st.tpl);
      if (sc > best) { best = sc; bx = px + dx; by = py + dy; }
    }
  const cx0 = bx, cy0 = by;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy) continue;
      const sc = score(img, cx0 + dx, cy0 + dy, st.tpl);
      if (sc > best) { best = sc; bx = cx0 + dx; by = cy0 + dy; }
    }
  return { cx: bx, cy: by, score: best };
}

/** Actualiza la plantilla mezclando un poco de la apariencia nueva (cambios de postura). */
export function refreshTemplate(img: ImageData, st: TrackState, alpha = 0.15) {
  const cur = readPatch(img, st.cx, st.cy, st.tpl.w, st.tpl.h);
  if (!cur) return;
  const raw = st.tpl.raw;
  for (let i = 0; i < raw.length; i++) raw[i] = raw[i] * (1 - alpha) + cur[i] * alpha;
  st.tpl.zn = normalize(raw);
}
