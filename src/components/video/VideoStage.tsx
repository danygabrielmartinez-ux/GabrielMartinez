import { useEffect, useRef, useState } from 'react';
import type { Pt } from '../../lib/types';
import { applyH, applyHw, type Mat3 } from '../../lib/video/homography';
import { Icon } from '../Icon';

const CYAN = '#00F0FF', LIME = '#39FF14', MAGENTA = '#FF2A85';
const FRAME = 1 / 25;           // paso de "cuadro a cuadro" (25 fps típico de cámaras)
const LOUPE = 150, ZOOM = 4;     // lupa de precisión

/** Capa adicional sobre el video (p. ej. jugadores): dibuja y recibe los toques/clics. */
export interface StageLayer {
  draw: (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
  /** devuelve true si empieza un arrastre */
  down: (p: Pt, t: number) => boolean;
  move: (p: Pt, dragging: boolean) => void;
  up: (p: Pt, t: number) => void;
  loupe: boolean;
  version: unknown;   // cambia cuando hay que redibujar
}

interface Props {
  src: string;
  layer?: StageLayer | null;
  onVideo?: (v: HTMLVideoElement | null) => void;
  onTime?: (t: number) => void;
  points: Record<string, Pt>;
  shortLabels: Record<string, string>;
  selectedId: string | null;
  badIds: Set<string>;
  img2pitch: Mat3 | null;
  pitch2img: Mat3 | null;
  polylines: Pt[][];
  showOverlay: boolean;
  onMeta: (m: { duration: number; width: number; height: number }) => void;
  onPoint: (id: string, p: Pt, final: boolean) => void;
  onSelect: (id: string) => void;
  onProbe: (p: Pt | null) => void;
  onError: () => void;
}

const fmt = (t: number) => {
  if (!Number.isFinite(t)) return '0:00';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};

export function VideoStage(props: Props) {
  const { src, points, shortLabels, selectedId, badIds, img2pitch, pitch2img, polylines, showOverlay, layer } = props;
  const layerDrag = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const dragId = useRef<string | null>(null);
  const [aspect, setAspect] = useState(16 / 9);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [cursor, setCursor] = useState<{ x: number; y: number; touch: boolean } | null>(null);
  const [probe, setProbe] = useState<Pt | null>(null);

  useEffect(() => { props.onTime?.(time); }, [time]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    props.onVideo?.(videoRef.current);
    return () => props.onVideo?.(null);
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps

  // tamaño del lienzo = tamaño exacto del video en pantalla
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // reloj suave mientras se reproduce
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      setTime(videoRef.current?.currentTime ?? 0);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // dibujo del calco de la cancha y de los puntos marcados
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !size.w) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size.w, size.h);
    const toPx = (p: Pt) => ({ x: p.x * size.w, y: p.y * size.h });

    if (showOverlay && pitch2img) {
      g.lineWidth = layer ? 1.2 : 2;
      g.globalAlpha = layer ? 0.35 : 1;
      g.strokeStyle = CYAN;
      g.shadowColor = CYAN;
      g.shadowBlur = 6;
      for (const line of polylines) {
        g.beginPath();
        let pen = false;
        for (const q of line) {
          const { p, w } = applyHw(pitch2img, q);
          if (w <= 0 || !Number.isFinite(p.x)) { pen = false; continue; }
          const s = toPx(p);
          if (pen) g.lineTo(s.x, s.y); else g.moveTo(s.x, s.y);
          pen = true;
        }
        g.stroke();
      }
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }

    if (layer) {
      layer.draw(g, size.w, size.h, time);
      return;
    }

    g.font = '600 12px Inter, system-ui, sans-serif';
    for (const [id, p] of Object.entries(points)) {
      const s = toPx(p);
      const sel = id === selectedId, bad = badIds.has(id);
      const col = sel ? MAGENTA : bad ? '#FFB020' : LIME;
      g.beginPath();
      g.arc(s.x, s.y, sel ? 9 : 7, 0, Math.PI * 2);
      g.lineWidth = 2;
      g.strokeStyle = '#09090B';
      g.fillStyle = col + '55';
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
      const t = shortLabels[id] ?? id;
      const tw = g.measureText(t).width;
      const lx = Math.min(size.w - tw - 10, s.x + 11), ly = Math.max(16, s.y - 10);
      g.fillStyle = 'rgba(9,9,11,.82)';
      g.fillRect(lx - 4, ly - 12, tw + 8, 17);
      g.fillStyle = col;
      g.fillText(t, lx, ly);
    }
  }, [size, points, selectedId, badIds, pitch2img, polylines, showOverlay, shortLabels, layer, layer?.version, layer ? time : 0]);

  // lupa
  useEffect(() => {
    const l = loupeRef.current, v = videoRef.current;
    if (!l || !v || !cursor || !v.videoWidth) return;
    const dpr = window.devicePixelRatio || 1;
    l.width = LOUPE * dpr;
    l.height = LOUPE * dpr;
    const g = l.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = v.videoWidth / size.w;
    const sw = (LOUPE / ZOOM) * k, sh = (LOUPE / ZOOM) * (v.videoHeight / size.h);
    try {
      g.imageSmoothingEnabled = false;
      g.drawImage(v, cursor.x * k - sw / 2, cursor.y * (v.videoHeight / size.h) - sh / 2, sw, sh, 0, 0, LOUPE, LOUPE);
    } catch { /* cuadro aún no disponible */ }
    g.strokeStyle = MAGENTA;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(LOUPE / 2, 0); g.lineTo(LOUPE / 2, LOUPE / 2 - 6);
    g.moveTo(LOUPE / 2, LOUPE / 2 + 6); g.lineTo(LOUPE / 2, LOUPE);
    g.moveTo(0, LOUPE / 2); g.lineTo(LOUPE / 2 - 6, LOUPE / 2);
    g.moveTo(LOUPE / 2 + 6, LOUPE / 2); g.lineTo(LOUPE, LOUPE / 2);
    g.stroke();
  }, [cursor, size, time]);

  // ── interacción ─────────────────────────────────────────────
  const local = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: Math.min(r.width, Math.max(0, e.clientX - r.left)), y: Math.min(r.height, Math.max(0, e.clientY - r.top)) };
  };
  const norm = (s: { x: number; y: number }): Pt => ({ x: s.x / size.w, y: s.y / size.h });

  const nearest = (s: { x: number; y: number }) => {
    let best: string | null = null, bd = 16;
    for (const [id, p] of Object.entries(points)) {
      const d = Math.hypot(p.x * size.w - s.x, p.y * size.h - s.y);
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  };

  const onDown = (e: React.PointerEvent) => {
    const s = local(e);
    if (layer) {
      layerDrag.current = layer.down(norm(s), videoRef.current?.currentTime ?? 0);
      if (layerDrag.current) {
        try { canvasRef.current?.setPointerCapture(e.pointerId); } catch { /* noop */ }
        setCursor({ ...s, touch: e.pointerType !== 'mouse' });
      }
      return;
    }
    const hit = nearest(s);
    if (hit) {
      dragId.current = hit;
      props.onSelect(hit);
    } else if (selectedId) {
      dragId.current = selectedId;
      props.onPoint(selectedId, norm(s), false);
    } else return;
    try { canvasRef.current?.setPointerCapture(e.pointerId); } catch { /* noop */ }
    setCursor({ ...s, touch: e.pointerType !== 'mouse' });
  };

  const onMove = (e: React.PointerEvent) => {
    const s = local(e);
    if (layer) {
      layer.move(norm(s), layerDrag.current);
      setCursor(layer.loupe || layerDrag.current ? { ...s, touch: e.pointerType !== 'mouse' } : null);
      const q = img2pitch ? applyH(img2pitch, norm(s)) : null;
      setProbe(q);
      props.onProbe(q);
      return;
    }
    const id = dragId.current;
    if (id) props.onPoint(id, norm(s), false);
    const calibrating = !!selectedId || !!id;
    setCursor(calibrating ? { ...s, touch: e.pointerType !== 'mouse' } : null);
    const q = img2pitch ? applyH(img2pitch, norm(s)) : null;
    setProbe(q);
    props.onProbe(q);
  };

  const onUp = (e: React.PointerEvent) => {
    if (layer) {
      if (layerDrag.current) layer.up(norm(local(e)), videoRef.current?.currentTime ?? 0);
      layerDrag.current = false;
      if (e.pointerType !== 'mouse' || !layer.loupe) setCursor(null);
      return;
    }
    const id = dragId.current;
    dragId.current = null;
    if (id) props.onPoint(id, norm(local(e)), true);
    if (e.pointerType !== 'mouse') { setCursor(null); setProbe(null); props.onProbe(null); }
  };

  const onLeave = () => {
    if (dragId.current || layerDrag.current) return;
    setCursor(null);
    setProbe(null);
    props.onProbe(null);
  };

  // ── controles ───────────────────────────────────────────────
  const v = () => videoRef.current!;
  const toggle = () => (v().paused ? v().play() : v().pause());
  const seek = (t: number) => {
    const vid = v();
    vid.currentTime = Math.min(vid.duration || 0, Math.max(0, t));
    setTime(vid.currentTime);
  };
  const step = (d: number) => { v().pause(); seek(v().currentTime + d); };

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'SELECT' || (e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === ' ') { e.preventDefault(); toggle(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(e.shiftKey ? 5 : FRAME); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(e.shiftKey ? -5 : -FRAME); }
  };

  const loupePos = cursor && {
    left: Math.min(size.w - LOUPE - 4, Math.max(4, cursor.x + (cursor.x > size.w - LOUPE - 40 ? -LOUPE - 24 : 24))),
    top: cursor.touch ? Math.max(4, cursor.y - LOUPE - 40) : Math.min(size.h - LOUPE - 4, Math.max(4, cursor.y - LOUPE / 2)),
  };

  return (
    <div className="flex flex-col gap-2 outline-none" tabIndex={0} onKeyDown={onKey}>
      <div ref={boxRef} className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: String(aspect) }}>
        <video
          ref={videoRef}
          src={src}
          className="absolute inset-0 h-full w-full"
          style={{ objectFit: 'fill' }}
          playsInline
          muted
          preload="auto"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            setAspect(el.videoWidth / el.videoHeight || 16 / 9);
            setDuration(el.duration);
            props.onMeta({ duration: el.duration, width: el.videoWidth, height: el.videoHeight });
          }}
          onError={() => props.onError()}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onSeeked={(e) => setTime(e.currentTarget.currentTime)}
          onTimeUpdate={(e) => !playing && setTime(e.currentTarget.currentTime)}
          onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
        />
        <canvas
          ref={canvasRef}
          className={'absolute inset-0 h-full w-full touch-none ' + (selectedId || layer ? 'cursor-crosshair' : img2pitch ? 'cursor-crosshair' : 'cursor-default')}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={onLeave}
        />
        {cursor && loupePos && (
          <canvas ref={loupeRef} className="pointer-events-none absolute rounded-full border-2 border-magenta-neon shadow-magenta"
            style={{ width: LOUPE, height: LOUPE, left: loupePos.left, top: loupePos.top }} />
        )}
        {probe && (
          <div className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-cyan-neon/60 bg-void/85 px-2.5 py-1 font-mono text-[13px] text-cyan-neon">
            x {probe.x.toFixed(1)} m · y {probe.y.toFixed(1)} m
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button onClick={toggle} className="btn-primary h-10 w-24 justify-center" aria-label={playing ? 'Pausa' : 'Reproducir'}>
          {playing ? 'Pausa' : 'Play'}
        </button>
        <CtlBtn label="−5 s" onClick={() => step(-5)} />
        <CtlBtn label="◂ cuadro" onClick={() => step(-FRAME)} />
        <CtlBtn label="cuadro ▸" onClick={() => step(FRAME)} />
        <CtlBtn label="+5 s" onClick={() => step(5)} />
        <label className="ml-1 flex items-center gap-1.5 text-[13px] text-zinc-400">
          Velocidad
          <select id="video-rate" value={rate} onChange={(e) => (v().playbackRate = +e.target.value)}
            className="h-10 rounded-lg border border-steel bg-graphite px-2 text-base text-snow">
            {[0.25, 0.5, 1, 1.5, 2].map((r) => <option key={r} value={r}>{r}×</option>)}
          </select>
        </label>
        <span className="ml-auto font-mono text-[13px] text-zinc-400">{fmt(time)} / {fmt(duration)}</span>
      </div>
      <input id="video-seek" type="range" min={0} max={duration || 0} step={0.01} value={time}
        onChange={(e) => seek(+e.target.value)} className="w-full accent-[#00F0FF]" aria-label="Posición del video" />
      <p className="flex items-center gap-1.5 text-[13px] text-zinc-500">
        <Icon name="move" className="h-3.5 w-3.5" />
        Espacio: play/pausa · ← → cuadro a cuadro · Shift + ← → saltos de 5 s
      </p>
    </div>
  );
}

function CtlBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="h-10 rounded-lg border border-steel bg-graphite/70 px-3 text-sm text-zinc-300 transition hover:border-cyan-neon/60 hover:text-snow">
      {label}
    </button>
  );
}
