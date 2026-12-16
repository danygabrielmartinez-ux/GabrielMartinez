import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fmtTime } from '../../lib/moments';
import { Icon } from '../Icon';

export interface TimelineMark {
  id: string;
  t: number;
  color: string;
  label: string;
}

interface Props {
  src: string;
  onVideo: (v: HTMLVideoElement | null) => void;
  onError: () => void;
  marks: TimelineMark[];
  onMark: (id: string) => void;
  caption?: ReactNode;          // cuadro con la descripción de la acción (encima del video)
}

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
const FRAME = 1 / 25;

/** Reproductor de video local con controles propios y marcas de las acciones en la línea de tiempo. */
export function MomentPlayer({ src, onVideo, onError, marks, onMark, caption }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    onVideo(ref.current);
    return () => onVideo(null);
  }, [onVideo, src]);

  useEffect(() => { if (ref.current) ref.current.playbackRate = rate; }, [rate, src]);

  // tiempo fluido mientras se reproduce
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => { if (ref.current) setT(ref.current.currentTime); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const v = () => ref.current!;
  const seek = (to: number) => { const vv = v(); vv.currentTime = Math.min(Math.max(0, to), vv.duration || to); setT(vv.currentTime); };
  const toggle = () => { const vv = v(); if (vv.paused) vv.play().catch(() => undefined); else vv.pause(); };
  const step = (d: number) => { v().pause(); seek(v().currentTime + d); };
  const fullscreen = () => {
    const el = box.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else el.requestFullscreen?.().catch(() => undefined);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('input, textarea, select')) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.shiftKey ? step(-FRAME) : seek(v().currentTime - 5); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.shiftKey ? step(FRAME) : seek(v().currentTime + 5); }
  };

  const pct = dur ? (t / dur) * 100 : 0;

  return (
    <div ref={box} tabIndex={-1} onKeyDown={onKey} className="flex flex-col gap-2 bg-void outline-none [&:fullscreen]:justify-center [&:fullscreen]:p-4">
      <div className="relative overflow-hidden rounded-xl border border-steel bg-black">
        <video
          ref={ref}
          src={src}
          playsInline
          preload="auto"
          onClick={toggle}
          onLoadedMetadata={(e) => { setDur(e.currentTarget.duration); setT(0); }}
          onDurationChange={(e) => setDur(e.currentTarget.duration)}
          onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
          onSeeked={(e) => setT(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onError={onError}
          className="block max-h-[70vh] w-full cursor-pointer bg-black object-contain"
        />
        {caption && <div className="pointer-events-none absolute inset-x-2 bottom-2 flex justify-center sm:inset-x-4 sm:bottom-4">{caption}</div>}
      </div>

      {/* línea de tiempo con las acciones marcadas */}
      <div className="relative h-7 select-none">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-steel">
          <div className="h-full rounded-full bg-cyan-neon shadow-[0_0_10px_#00F0FF]" style={{ width: `${pct}%` }} />
        </div>
        <input
          type="range" min={0} max={dur || 0} step={0.04} value={Math.min(t, dur || 0)}
          onChange={(e) => seek(+e.target.value)}
          aria-label="Barra de tiempo"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        {dur > 0 && marks.map((m) => (
          <button key={m.id} title={m.label} aria-label={m.label} onClick={() => onMark(m.id)}
            className="absolute top-0 h-7 w-2.5 -translate-x-1/2"
            style={{ left: `${Math.min(100, (m.t / dur) * 100)}%` }}>
            <span className="mx-auto block h-4 w-1 rounded-full" style={{ background: m.color, boxShadow: `0 0 6px ${m.color}` }} />
          </button>
        ))}
        <span className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-void bg-snow"
          style={{ left: `${pct}%` }} />
      </div>

      {/* controles */}
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={toggle} className="btn-primary min-w-[96px] justify-center" aria-label={playing ? 'Pausa' : 'Reproducir'}>
          {playing ? <><PauseIcon />Pausa</> : <><PlayIcon />Play</>}
        </button>
        <button onClick={() => seek(t - 5)} className="btn-ghost" title="Retroceder 5 s">−5 s</button>
        <button onClick={() => seek(t + 5)} className="btn-ghost" title="Adelantar 5 s">+5 s</button>
        <button onClick={() => step(-FRAME)} className="btn-ghost hidden sm:flex" title="Cuadro anterior">◂ cuadro</button>
        <button onClick={() => step(FRAME)} className="btn-ghost hidden sm:flex" title="Cuadro siguiente">cuadro ▸</button>
        <label className="flex items-center gap-1.5 text-[13px] text-zinc-400">
          Velocidad
          <select id="video-speed" value={rate} onChange={(e) => setRate(+e.target.value)}
            className="h-10 rounded-lg border border-steel bg-graphite px-2 text-base text-snow">
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
        <span className="ml-auto font-mono text-[13px] text-zinc-300" aria-live="off">
          <span className="text-snow">{fmtTime(t, true)}</span> / {fmtTime(dur)}
        </span>
        <button onClick={fullscreen} className="btn-ghost" title="Pantalla completa" aria-label="Pantalla completa">
          <Icon name="expand" />
        </button>
      </div>
      <p className="hidden text-[12px] text-zinc-500 sm:block">Teclado (con el video seleccionado): Espacio play/pausa · ← → 5 s · Shift + ← → cuadro a cuadro</p>
    </div>
  );
}

const PlayIcon = () => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5z" /></svg>;
const PauseIcon = () => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>;
