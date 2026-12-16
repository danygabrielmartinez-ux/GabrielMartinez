import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MomentPhase, OwnSystem, VideoEvent, VideoLibrary, VideoSession } from '../../lib/types';
import { PHASES, PHASE_BY_ID, fmtTime, videoKey } from '../../lib/moments';
import { uid } from '../../lib/geometry';
import { MomentPlayer, type TimelineMark } from './MomentPlayer';
import { PhaseBox } from './PhaseBox';
import { Icon } from '../Icon';

interface Props {
  own: OwnSystem;
  library: VideoLibrary;                                   // videos anotados de este sistema
  onChange: (fn: (lib: VideoLibrary) => VideoLibrary) => void;
}

interface OpenFile { url: string; key: string; name: string; size: number }

const PREROLLS = [0, 2, 3, 5];
const PREROLL_KEY = 'modelo-de-juego:momentos:contexto';

/** Video-análisis por momentos del juego: video + 4 pizarras de fase con acciones geolocalizadas. */
export function VideoMoments({ own, library, onChange }: Props) {
  const [file, setFile] = useState<OpenFile | null>(null);
  const [chosenKey, setChosenKey] = useState<string | null>(null);   // video anotado elegido sin abrir el archivo
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [active, setActive] = useState<VideoEvent | null>(null);
  const [needFile, setNeedFile] = useState(false);
  const [preroll, setPreroll] = useState<number>(() => {
    const raw = localStorage.getItem(PREROLL_KEY);
    const v = raw === null ? NaN : Number(raw);
    return PREROLLS.includes(v) ? v : 3;
  });
  const videoEl = useRef<HTMLVideoElement | null>(null);
  const playerBox = useRef<HTMLDivElement>(null);

  useEffect(() => { try { localStorage.setItem(PREROLL_KEY, String(preroll)); } catch { /* noop */ } }, [preroll]);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);
  // al cambiar de sistema se cierra lo elegido (cada sistema tiene sus propios videos anotados)
  useEffect(() => { setChosenKey(null); setActive(null); }, [own]);

  const key = file?.key ?? chosenKey;
  const session: VideoSession | null = key
    ? library[key] ?? (file ? { key: file.key, name: file.name, size: file.size, events: [], updatedAt: new Date().toISOString() } : null)
    : null;
  const events = session?.events ?? [];

  const byPhase = useMemo(() => {
    const out = Object.fromEntries(PHASES.map((p) => [p.id, [] as VideoEvent[]])) as Record<MomentPhase, VideoEvent[]>;
    for (const e of events) out[e.phase]?.push(e);
    for (const p of PHASES) out[p.id].sort((a, b) => a.t - b.t || a.createdAt.localeCompare(b.createdAt));
    return out;
  }, [events]);

  const openFile = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('video/') && !/\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(f.name)) {
      setError('Ese archivo no parece un video. Elegí un MP4, MOV o WEBM.');
      return;
    }
    setError(null);
    setActive(null);
    setNeedFile(false);
    setChosenKey(null);
    setFile({ url: URL.createObjectURL(f), key: videoKey(f), name: f.name, size: f.size });
  };

  const onVideo = useCallback((v: HTMLVideoElement | null) => { videoEl.current = v; }, []);

  // quita la descripción cuando el video ya pasó bastante después de la acción
  useEffect(() => {
    const v = videoEl.current;
    if (!v || !active) return;
    const check = () => { if (v.currentTime > active.t + 10 || v.currentTime < active.t - preroll - 2) setActive(null); };
    v.addEventListener('timeupdate', check);
    return () => v.removeEventListener('timeupdate', check);
  }, [active, preroll, file]);

  const writeSession = (fn: (events: VideoEvent[]) => VideoEvent[]) => {
    if (!session) return;
    const dur = videoEl.current?.duration;
    onChange((lib) => {
      const cur = lib[session.key] ?? session;
      return {
        ...lib,
        [session.key]: {
          ...cur,
          duration: Number.isFinite(dur) && file?.key === session.key ? dur : cur.duration,
          events: fn(cur.events),
          updatedAt: new Date().toISOString(),
        },
      };
    });
  };

  const grabTime = () => {
    const v = videoEl.current;
    if (!v || !file) return null;
    v.pause();
    return Math.round(v.currentTime * 10) / 10;
  };

  const save = (phase: MomentPhase) => (d: { id: string | null; x: number; y: number; t: number; note: string }) => {
    if (d.id) {
      writeSession((evs) => evs.map((e) => (e.id === d.id ? { ...e, x: d.x, y: d.y, t: d.t, note: d.note } : e)));
    } else {
      writeSession((evs) => [...evs, { id: uid(), phase, x: d.x, y: d.y, t: d.t, note: d.note, createdAt: new Date().toISOString() }]);
    }
  };

  const remove = (id: string) => {
    writeSession((evs) => evs.filter((e) => e.id !== id));
    if (active?.id === id) setActive(null);
  };

  const jump = (ev: VideoEvent) => {
    setActive(ev);
    const v = videoEl.current;
    // en pantallas chicas, que el video quede a la vista
    const box = playerBox.current?.getBoundingClientRect();
    if (box && (box.top < 0 || box.top > window.innerHeight * 0.6)) playerBox.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!v || !file) { setNeedFile(true); return; }
    v.currentTime = Math.max(0, ev.t - preroll);
    v.play().catch(() => undefined);
  };

  const marks: TimelineMark[] = events.map((e) => {
    const ph = PHASE_BY_ID[e.phase];
    const n = byPhase[e.phase].indexOf(e) + 1;
    return { id: e.id, t: e.t, color: ph.color, label: `${ph.title} #${n} · ${fmtTime(e.t)}${e.note ? ' — ' + e.note : ''}` };
  });

  const activeNum = active ? byPhase[active.phase].findIndex((e) => e.id === active.id) + 1 : 0;
  const caption = active && (
    <div className="pointer-events-auto max-w-xl rounded-xl border bg-void/85 px-4 py-2.5 shadow-lg backdrop-blur"
      style={{ borderColor: PHASE_BY_ID[active.phase].color }} role="status">
      <div className="flex items-center gap-2 text-[13px]">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: PHASE_BY_ID[active.phase].color }} />
        <span className="font-semibold" style={{ color: PHASE_BY_ID[active.phase].color }}>{PHASE_BY_ID[active.phase].title} #{activeNum}</span>
        <span className="font-mono text-zinc-300">{fmtTime(active.t)}</span>
        <button onClick={() => setActive(null)} className="ml-auto text-zinc-400 hover:text-snow" aria-label="Cerrar descripción"><Icon name="close" className="h-4 w-4" /></button>
      </div>
      <p className={'mt-1 whitespace-pre-line text-sm sm:text-base ' + (active.note ? 'text-snow' : 'italic text-zinc-400')}>{active.note || 'Sin nota'}</p>
    </div>
  );

  const saved = Object.values(library).filter((s) => s.events.length).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const fileInput = (id: string) => (
    <input id={id} type="file" accept="video/*,.mp4,.mov,.m4v,.webm" className="hidden"
      onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-snow sm:text-3xl">
            Video-análisis por momentos <span className="font-mono text-cyan-neon">{own}</span>
          </h2>
          <p className="text-[13px] text-zinc-400">El video se reproduce en tu navegador y no se sube a ningún servidor. Las acciones se guardan solas en este sistema.</p>
        </div>
        {session && (
          <label className="flex items-center gap-2 text-[13px] text-zinc-400" title="Cuántos segundos antes de la acción empieza a reproducirse">
            Al ver una jugada, empezar
            <select id="preroll" value={preroll} onChange={(e) => setPreroll(+e.target.value)}
              className="h-10 rounded-lg border border-steel bg-graphite px-2 text-base text-snow">
              {PREROLLS.map((p) => <option key={p} value={p}>{p ? `${p} s antes` : 'justo en la acción'}</option>)}
            </select>
          </label>
        )}
      </div>

      {!session ? (
        /* sin video: elegir uno */
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <label
            htmlFor="video-file"
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); openFile(e.dataTransfer.files?.[0]); }}
            className={'glass flex min-h-[300px] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-8 text-center transition ' +
              (dragOver ? 'border-cyan-neon bg-cyan-neon/5' : 'border-steel hover:border-cyan-neon/60')}
          >
            <svg viewBox="0 0 120 80" className="w-44 max-w-full" aria-hidden>
              <rect x="4" y="8" width="112" height="64" rx="6" fill="#141418" stroke="#27272A" />
              <path d="M50 26v28l24-14z" fill="none" stroke="#00F0FF" strokeWidth="2" strokeLinejoin="round" />
              {PHASES.map((p, i) => <circle key={p.id} cx={22 + i * 25} cy={64} r="3" fill={p.color} />)}
            </svg>
            <div>
              <p className="font-display text-xl font-semibold text-snow">Subí el video del partido</p>
              <p className="mt-1 text-sm text-zinc-400">Arrastralo acá o tocá para elegirlo · MP4 (recomendado), MOV o WEBM</p>
            </div>
            <span className="btn-primary"><Icon name="upload" />Elegir video</span>
            {fileInput('video-file')}
            {error && <p className="text-sm text-magenta-neon">{error}</p>}
          </label>

          <div className="glass flex flex-col gap-3 rounded-2xl p-5 text-sm text-zinc-300">
            <h3 className="font-display text-lg font-semibold text-snow">Cómo funciona</h3>
            <ol className="flex list-decimal flex-col gap-2 pl-5 marker:font-mono marker:text-cyan-neon">
              <li>Reproducí el video y pausalo en la jugada que te interesa.</li>
              <li>Tocá la cancha de la fase que corresponde (<span style={{ color: PHASES[0].color }}>Inicio arco propio</span>, <span style={{ color: PHASES[1].color }}>Inicio arco rival</span>, <span style={{ color: PHASES[2].color }}>Fase ofensiva</span> o <span style={{ color: PHASES[3].color }}>Fase defensiva</span>) en el lugar donde ocurrió.</li>
              <li>El minuto se toma solo; escribí la nota y guardá.</li>
              <li>Tocá cualquier punto o nota para volver a ver esa jugada.</li>
            </ol>
            {saved.length > 0 && (
              <div className="mt-2 border-t border-steel pt-3">
                <p className="mb-2 text-[13px] text-zinc-400">Videos ya analizados en {own}. Volvé a abrir el mismo archivo para ver las jugadas, o mirá sus notas:</p>
                <ul className="flex flex-col gap-1.5">
                  {saved.map((s) => (
                    <li key={s.key}>
                      <button onClick={() => { setChosenKey(s.key); setActive(null); }}
                        className="flex w-full items-center gap-2 rounded-lg border border-steel px-2.5 py-2 text-left font-mono text-[13px] text-zinc-300 hover:border-cyan-neon/60 hover:text-snow">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-lime-neon" />
                        <span className="min-w-0 flex-1 truncate">{s.name}</span>
                        <span className="shrink-0 text-zinc-500">{s.events.length} {s.events.length === 1 ? 'acción' : 'acciones'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* video (queda fijo al costado en pantallas grandes) */}
          <section ref={playerBox} className="glass flex min-w-0 scroll-mt-4 flex-col gap-3 self-start rounded-2xl p-3 sm:p-4 xl:sticky xl:top-[124px]">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-mono text-[13px] text-zinc-400" title={session.name}>{session.name}</p>
              <span className="font-mono text-[13px] text-zinc-500">{events.length} {events.length === 1 ? 'acción' : 'acciones'}</span>
              <label htmlFor="video-file-2" className="btn-ghost cursor-pointer"><Icon name="upload" />{file ? 'Cambiar video' : 'Abrir video'}</label>
              {fileInput('video-file-2')}
              <button onClick={() => { setFile(null); setChosenKey(null); setActive(null); setError(null); }} className="btn-ghost" title="Volver a la lista de videos">
                <Icon name="close" />Cerrar
              </button>
            </div>
            {file && !error ? (
              <MomentPlayer
                key={file.url}
                src={file.url}
                onVideo={onVideo}
                onError={() => setError('Tu navegador no puede reproducir este video. Convertilo a MP4 (H.264) e intentá de nuevo.')}
                marks={marks}
                onMark={(id) => { const ev = events.find((e) => e.id === id); if (ev) jump(ev); }}
                caption={caption}
              />
            ) : (
              <label htmlFor="video-file-2"
                className={'flex min-h-[220px] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center ' +
                  (needFile ? 'border-cyan-neon bg-cyan-neon/5' : 'border-steel')}>
                {error ? (
                  <p className="text-sm text-magenta-neon">{error}</p>
                ) : (
                  <>
                    <p className="text-sm text-zinc-300">Para ver las jugadas, abrí el archivo <b className="font-mono text-snow">{session.name}</b></p>
                    {active && (
                      <p className="text-sm text-zinc-400">
                        {PHASE_BY_ID[active.phase].title} #{activeNum} · <span className="font-mono">{fmtTime(active.t)}</span>{active.note ? ` — ${active.note}` : ''}
                      </p>
                    )}
                  </>
                )}
                <span className="btn-primary"><Icon name="upload" />Abrir video</span>
              </label>
            )}
            {file && session.events.length === 0 && (
              <p className="text-[13px] text-zinc-500">Pausá en una jugada y tocá la cancha de la fase que corresponde para anotarla.</p>
            )}
          </section>

          {/* 4 cajas de fases */}
          <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-1">
            {PHASES.map((p, i) => (
              <PhaseBox
                key={`${own}/${session.key}/${p.id}`}
                phase={p}
                index={i + 1}
                events={byPhase[p.id]}
                activeId={active?.phase === p.id ? active.id : null}
                hasVideo={!!file && !error}
                grabTime={grabTime}
                onSave={save(p.id)}
                onDelete={remove}
                onJump={jump}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
