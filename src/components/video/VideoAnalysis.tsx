import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { OwnSystem, Pt } from '../../lib/types';
import { invert3, reprojectionErrors, solveHomography, wellPosed } from '../../lib/video/homography';
import { FIELD_PRESETS, landmarks, pitchPolylines } from '../../lib/video/landmarks';
import {
  emptyCalibration, loadVideoStore, saveVideoStore, videoKey,
  type Calibration, type VideoMeta, type VideoStoreData,
} from '../../lib/video/videoStore';
import { VideoStage, type StageLayer } from './VideoStage';
import { CalibrationPitch, type PitchDot } from './CalibrationPitch';
import { PlayersPanel, type TrackRun } from './PlayersPanel';
import { LiveBoard, type LivePos } from './LiveBoard';
import { applyH } from '../../lib/video/homography';
import { boxSize, pxPerMeter, runTracking } from '../../lib/video/runTracking';
import { STEP, loadTracks, posAt, saveTracks, stepOf, trail, type TrackTeam, type TrackedPlayer } from '../../lib/video/tracks';
import { uid } from '../../lib/geometry';
import { Icon } from '../Icon';

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const BAD_M = 1.5;   // error por punto (m) a partir del cual se marca para revisar

const PHASES = [
  { n: 1, label: 'Video y calibración', ready: true },
  { n: 2, label: 'Seguimiento de jugadores', ready: true },
  { n: 3, label: 'Pizarra 2D y métricas', ready: true },
];

export function VideoAnalysis({ own }: { own: OwnSystem }) {
  const [store, setStore] = useState<VideoStoreData>(loadVideoStore);
  const [file, setFile] = useState<{ url: string; key: string; name: string; size: number } | null>(null);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [calib, setCalib] = useState<Calibration>(emptyCalibration);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState(true);
  const [probe, setProbe] = useState<Pt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // ── fase 2: jugadores ───────────────────────────────────────
  const [mode, setMode] = useState<'calib' | 'players' | 'board'>('calib');
  const [players, setPlayers] = useState<TrackedPlayer[]>([]);
  const [pSel, setPSel] = useState<string | null>(null);
  const [placing, setPlacing] = useState<TrackTeam | null>(null);
  const [run, setRun] = useState<TrackRun | null>(null);
  const [trackDur, setTrackDur] = useState(10);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const videoEl = useRef<HTMLVideoElement | null>(null);
  const stopRef = useRef(false);
  const dragPid = useRef<string | null>(null);
  const loadedKey = useRef<string | null>(null);
  const tracksKey = file ? `${own}|${file.key}` : null;

  useEffect(() => {
    loadedKey.current = null;
    setPlayers([]);
    setPSel(null);
    setPlacing(null);
    setLastResult(null);
    if (!tracksKey) return;
    let alive = true;
    loadTracks(tracksKey).then((ps) => {
      if (!alive) return;
      setPlayers(ps);
      loadedKey.current = tracksKey;
    });
    return () => { alive = false; };
  }, [tracksKey]);

  useEffect(() => {
    if (!tracksKey || loadedKey.current !== tracksKey || run) return;
    const t = setTimeout(() => saveTracks(tracksKey, players), 500);
    return () => clearTimeout(t);
  }, [players, tracksKey, run]);

  // al abrir un video (o cambiar de sistema) se recupera su calibración guardada
  useEffect(() => {
    if (!file) return;
    const saved = store.systems[own]?.videos[file.key]?.calibration;
    if (saved) setCalib(saved);
    else {
      const all = Object.values(store.systems[own]?.videos ?? {});
      const prev = all[all.length - 1]?.calibration;
      setCalib({ ...emptyCalibration(), fieldL: prev?.fieldL ?? 105, fieldW: prev?.fieldW ?? 68 });
    }
    setSelectedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file?.key, own]);

  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  const persist = (next: Calibration, m: VideoMeta | null = meta) => {
    if (!file || !m) return;
    const sys = store.systems[own] ?? { videos: {} };
    const data: VideoStoreData = {
      ...store,
      systems: { ...store.systems, [own]: { videos: { ...sys.videos, [file.key]: { meta: m, calibration: next } } } },
    };
    setStore(data);
    setSaveFailed(!saveVideoStore(data));
  };

  const updateCalib = (next: Calibration, save = true) => {
    const c = { ...next, updatedAt: new Date().toISOString() };
    setCalib(c);
    if (save) persist(c);
  };

  const openFile = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('video/') && !/\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(f.name)) {
      setError('Ese archivo no parece un video. Elegí un MP4, MOV o WEBM.');
      return;
    }
    setError(null);
    setMeta(null);
    setFile({ url: URL.createObjectURL(f), key: videoKey(f), name: f.name, size: f.size });
  };

  // ── cálculo de la calibración ───────────────────────────────
  const marks = useMemo(() => landmarks(calib.fieldL, calib.fieldW), [calib.fieldL, calib.fieldW]);
  const polylines = useMemo(() => pitchPolylines(calib.fieldL, calib.fieldW), [calib.fieldL, calib.fieldW]);
  const byId = useMemo(() => Object.fromEntries(marks.map((m) => [m.id, m])), [marks]);
  const shortLabels = useMemo(
    () => Object.fromEntries(marks.map((m) => [m.id, m.group.startsWith('Área') ? `${m.label} (${m.group === 'Área izquierda' ? 'izq.' : 'der.'})` : m.label])),
    [marks],
  );

  const placedIds = Object.keys(calib.points).filter((id) => byId[id]);
  const imgPts = placedIds.map((id) => calib.points[id]);
  const pitchPts = placedIds.map((id) => ({ x: byId[id].x, y: byId[id].y }));
  const posed = wellPosed(pitchPts);
  const H = useMemo(() => (posed ? solveHomography(imgPts, pitchPts) : null), [posed, JSON.stringify(imgPts), JSON.stringify(pitchPts)]); // eslint-disable-line react-hooks/exhaustive-deps
  const Hinv = useMemo(() => (H ? invert3(H) : null), [H]);
  const errs = H ? reprojectionErrors(H, imgPts, pitchPts) : [];
  const meanErr = errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : 0;
  const badIds = useMemo(
    () => new Set(placedIds.length >= 5 ? placedIds.filter((_, i) => errs[i] > BAD_M) : []),
    [placedIds.join(), errs.join()], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => { if (!H && mode !== 'calib') setMode('calib'); }, [H, mode]);

  const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
  const boxNorm = (foot: Pt, size: number) => {
    if (!H || !Hinv || !meta) return { w: 0.012, h: 0.03 };
    const { w, h } = boxSize(pxPerMeter(foot, H, Hinv, meta.width, meta.height), size);
    return { w: w / meta.width, h: h / meta.height };
  };
  const setSample = (id: string, k: number, p: Pt) =>
    setPlayers((ps) => ps.map((pl) => (pl.id === id ? { ...pl, samples: { ...pl.samples, [k]: [r4(p.x), r4(p.y), 1] }, lostAt: undefined } : pl)));

  const selMissing = players.find((x) => x.id === pSel && !posAt(x, time));
  const getPositions = useCallback((t: number, withStale = false): LivePos[] => {
    if (!H) return [];
    return players.flatMap((pl) => {
      let f: Pt | null = posAt(pl, t);
      let stale = false;
      if (!f && withStale) {
        // sin posición ahora: se muestra (atenuado) donde se lo vio por última vez en los 10 s anteriores
        const k = stepOf(t);
        for (let j = k - 1; j >= k - 100 && !f; j--) {
          const sm = pl.samples[j];
          if (sm) f = { x: sm[0], y: sm[1] };
        }
        stale = !!f;
      }
      const q = f && applyH(H, f);
      // en la pizarra nadie sale de la cancha: se ajusta a las líneas (pequeños errores de medida o de seguimiento)
      return q ? [{ id: pl.id, num: pl.num, team: pl.team, x: clamp(q.x, 0, calib.fieldL), y: clamp(q.y, 0, calib.fieldW), stale }] : [];
    });
  }, [players, H, calib.fieldL, calib.fieldW]);

  const visibleIds = new Set(players.filter((pl) => posAt(pl, time)).map((pl) => pl.id));
  const dots: PitchDot[] = H
    ? players.flatMap((pl) => {
        const f = posAt(pl, time);
        const q = f && applyH(H, f);
        return q ? [{ id: pl.id, team: pl.team, num: pl.num, selected: pl.id === pSel, x: clamp(q.x, 0, calib.fieldL), y: clamp(q.y, 0, calib.fieldW) }] : [];
      })
    : [];

  const layer: StageLayer | null = mode === 'calib' ? null : {
    version: players.length + ':' + pSel + ':' + placing + ':' + JSON.stringify(run) + ':' + players.reduce((a, pl) => a + Object.keys(pl.samples).length, 0),
    loupe: !!placing || !!selMissing,
    draw: (g, w, h, t) => {
      for (const pl of players) {
        const pos = posAt(pl, t);
        if (!pos) continue;
        const col = pl.team === 'own' ? '#00F0FF' : '#FF2A85';
        const sel = pl.id === pSel;
        const b = boxNorm(pos, pl.size);
        const tr = trail(pl, t);
        if (tr.length > 1) {
          g.beginPath();
          tr.forEach((q, i) => (i ? g.lineTo(q.x * w, q.y * h) : g.moveTo(q.x * w, q.y * h)));
          g.strokeStyle = col;
          g.globalAlpha = 0.45;
          g.lineWidth = 2;
          g.stroke();
          g.globalAlpha = 1;
        }
        const bx = (pos.x - b.w / 2) * w, by = (pos.y - b.h) * h, bw = b.w * w, bh = b.h * h;
        g.lineWidth = sel ? 2.5 : 1.5;
        g.strokeStyle = sel ? '#FAFAFA' : col;
        g.strokeRect(bx, by, bw, bh);
        g.beginPath();
        g.ellipse(pos.x * w, pos.y * h, Math.max(5, bw * 0.7), Math.max(2.5, bw * 0.28), 0, 0, Math.PI * 2);
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.stroke();
        const label = String(pl.num);
        g.font = '700 12px JetBrains Mono, monospace';
        const tw = g.measureText(label).width;
        g.fillStyle = pl.team === 'own' ? '#FAFAFA' : '#27272A';
        g.fillRect(bx + bw / 2 - tw / 2 - 4, by - 17, tw + 8, 15);
        g.strokeStyle = col;
        g.lineWidth = 1;
        g.strokeRect(bx + bw / 2 - tw / 2 - 4, by - 17, tw + 8, 15);
        g.fillStyle = pl.team === 'own' ? '#09090B' : '#FAFAFA';
        g.fillText(label, bx + bw / 2 - tw / 2, by - 5);
      }
    },
    down: (p, t) => {
      if (run) return false;
      videoEl.current?.pause();
      const k = stepOf(t);
      if (placing) {
        const used = new Set(players.filter((x) => x.team === placing).map((x) => x.num));
        let num = 1;
        while (used.has(num)) num++;
        const pl: TrackedPlayer = { id: uid(), team: placing, num, size: 1, samples: { [k]: [r4(p.x), r4(p.y), 1] } };
        setPlayers((ps) => [...ps, pl]);
        setPSel(pl.id);
        return false;
      }
      // jugador seleccionado sin posición en este momento (perdido o no marcado aquí): el clic lo reubica
      const selPl = players.find((x) => x.id === pSel);
      if (selPl && !posAt(selPl, t)) {
        setSample(selPl.id, k, p);
        dragPid.current = selPl.id;
        return true;
      }
      let best: string | null = null, bd = Infinity;
      for (const pl of players) {
        const pos = posAt(pl, t);
        if (!pos) continue;
        const b = boxNorm(pos, pl.size);
        const inBox = Math.abs(p.x - pos.x) < b.w * 0.8 && p.y < pos.y + b.h * 0.25 && p.y > pos.y - b.h * 1.1;
        const d = Math.hypot(p.x - pos.x, (p.y - pos.y) * 0.6);
        if ((inBox || d < 0.015) && d < bd) { bd = d; best = pl.id; }
      }
      setPSel(best);
      dragPid.current = best;
      return !!best;
    },
    move: (p, dragging) => {
      if (dragging && dragPid.current) setSample(dragPid.current, stepOf(videoEl.current?.currentTime ?? time), p);
    },
    up: (p, t) => {
      if (dragPid.current) setSample(dragPid.current, stepOf(t), p);
      dragPid.current = null;
    },
  };

  // estado más reciente, para los eventos del video (play / timeupdate)
  const live = useRef({ players, run, mode, trackDur, H, Hinv, auto: true, field: { L: calib.fieldL, W: calib.fieldW } });
  live.current = { ...live.current, players, run, mode, trackDur, H, Hinv, field: { L: calib.fieldL, W: calib.fieldW } };
  const runningRef = useRef(false);
  const autoTried = useRef(-1);
  const [autoTrack, setAutoTrack] = useState(true);
  live.current.auto = autoTrack;

  /** Sigue a los jugadores desde `fromT`. Con `resume`, al terminar vuelve a ese momento y reproduce. */
  const startTracking = async (opts: { fromT?: number; resume?: boolean } = {}) => {
    const v = videoEl.current;
    const L = live.current;
    if (!v || !L.H || !L.Hinv || runningRef.current) return;
    runningRef.current = true;
    const fromT = Math.round((opts.fromT ?? v.currentTime) / STEP) * STEP;
    const toT = L.trackDur ? Math.min(v.duration, fromT + L.trackDur) : v.duration;
    stopRef.current = false;
    setPlacing(null);
    setLastResult(null);
    const copy = L.players.map((p) => ({ ...p, samples: { ...p.samples } }));
    const snap = () => copy.map((p) => ({ ...p, samples: { ...p.samples } }));
    setRun({ k: stepOf(fromT), k0: stepOf(fromT), k1: stepOf(toT) });
    let last = 0;
    let res = { lost: 0, steps: 0 };
    try {
      res = await runTracking({
        video: v, players: copy, fromT, toT, img2pitch: L.H, pitch2img: L.Hinv, field: L.field,
        shouldStop: () => stopRef.current,
        onProgress: (k, k0, k1) => {
          setRun({ k, k0, k1 });
          if (k - last >= 3) { last = k; setPlayers(snap()); }
        },
      });
    } finally {
      const final = snap();
      live.current.players = final;
      setPlayers(final);
      setRun(null);
      runningRef.current = false;
      if (tracksKey) saveTracks(tracksKey, final);
    }
    setLastResult(
      `Listo: ${(res.steps * STEP).toFixed(1)} s analizados` +
        (res.lost ? ` · ${res.lost} pérdida${res.lost > 1 ? 's' : ''} para revisar (en naranja en la lista del paso 2)` : ' · sin pérdidas'),
    );
    if (opts.resume && !stopRef.current) {
      v.currentTime = fromT;
      v.play().catch(() => undefined);
    } else v.currentTime = fromT;
  };

  /** ¿Hay jugadores con posición ahora pero todavía sin seguir hacia adelante? */
  const needsTracking = (ps: TrackedPlayer[], t: number) => {
    const k = stepOf(t);
    return ps.some((pl) => posAt(pl, t) && !pl.samples[k + 1] && !pl.samples[k + 2] && !(pl.lostAt !== undefined && pl.lostAt <= k + 2));
  };

  // Seguimiento automático: al reproducir, si hay jugadores marcados sin seguir, se siguen solos.
  const [vidReady, setVidReady] = useState(0);
  useEffect(() => {
    const v = videoEl.current;
    if (!v) return;
    const check = () => {
      const L = live.current;
      if (!L.auto || L.mode === 'calib' || runningRef.current || v.paused || v.ended) return;
      const t = v.currentTime;
      const k = stepOf(t);
      if (autoTried.current === k || !needsTracking(L.players, t)) return;
      if (v.duration - t < STEP * 2) return;
      autoTried.current = k;
      v.pause();
      void startTracking({ fromT: t, resume: true });
    };
    const onPlay = () => {
      if (runningRef.current) { v.pause(); return; }
      check();
    };
    v.addEventListener('play', onPlay);
    v.addEventListener('timeupdate', check);
    return () => { v.removeEventListener('play', onPlay); v.removeEventListener('timeupdate', check); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vidReady, file?.key]);

  const quality = !H
    ? null
    : placedIds.length < 5
      ? { c: 'text-cyan-neon', t: 'Ajuste exacto con 4 puntos. Agregá 1 o 2 más para medir la precisión.' }
      : meanErr < 0.6
        ? { c: 'text-lime-neon', t: `Excelente · error medio ${meanErr.toFixed(2)} m` }
        : meanErr < BAD_M
          ? { c: 'text-cyan-neon', t: `Aceptable · error medio ${meanErr.toFixed(2)} m` }
          : { c: 'text-magenta-neon', t: `Revisá los puntos en naranja · error medio ${meanErr.toFixed(2)} m` };

  const instruction = selectedId
    ? <>Ahora hacé clic en el video sobre: <b className="text-magenta-neon">{shortLabels[selectedId]}</b>. Podés arrastrarlo para afinar.</>
    : !H
      ? placedIds.length >= 4
        ? <>Los puntos marcados están casi en línea. Agregá puntos en otra zona (por ejemplo, un vértice del área o una esquina).</>
        : <>Tocá un punto de referencia en la <b className="text-snow">cancha 2D</b> y después marcalo en el video ({placedIds.length}/4 mínimo).</>
      : <>Calibración lista: las líneas cian deben coincidir con las del video. Pasá el mouse por el video para ver las coordenadas en metros.</>;

  const playersInstruction = run
    ? <>Siguiendo a los jugadores cuadro a cuadro… podés <b className="text-snow">Detener</b> cuando quieras.</>
    : placing
      ? <>Hacé clic en los <b className={placing === 'own' ? 'text-cyan-neon' : 'text-magenta-neon'}>pies</b> de cada jugador {placing === 'own' ? 'propio' : 'rival'} (se numeran solos; después podés cambiar el número). Al final tocá <b className="text-snow">Terminar de marcar</b>.</>
      : selMissing
        ? <>Hacé clic en el video donde está ahora el <b className={selMissing.team === 'own' ? 'text-cyan-neon' : 'text-magenta-neon'}>#{selMissing.num}</b> para reubicarlo; después tocá <b className="text-snow">Seguir jugadores</b>.</>
      : !players.length
        ? <>Pausá en el inicio de la jugada y marcá a los jugadores con <b className="text-snow">+ Equipo propio</b> y <b className="text-snow">+ Rival</b>.</>
        : <>Dale <b className="text-snow">Play</b> (o tocá <b className="text-snow">Seguir jugadores</b>). Si alguno se pierde o se cambia, pausá, arrastralo a su lugar y volvé a seguir desde ahí.</>;

  const boardInstruction = run
    ? <>Siguiendo a los jugadores… en un momento el video sigue solo.</>
    : placing
      ? <>Tocá los <b className={placing === 'own' ? 'text-cyan-neon' : 'text-magenta-neon'}>pies</b> de cada jugador {placing === 'own' ? 'propio' : 'rival'} en el video. Aparecen al instante en la pizarra. Al final tocá <b className="text-snow">Terminar de marcar</b>.</>
      : !players.length
        ? <>Pausá el video, tocá <b className="text-snow">+ Propio</b> o <b className="text-snow">+ Rival</b> (arriba de la pizarra) y marcá los pies de cada jugador. Después dale <b className="text-snow">Play</b>: se siguen solos.</>
        : <>Dale <b className="text-snow">Play</b>: los jugadores se siguen solos y la pizarra se mueve con ellos (líneas, sistema y distancias en cada momento).</>;

  const onPoint = (id: string, p: Pt, final: boolean) => {
    const next = { ...calib, points: { ...calib.points, [id]: p } };
    updateCalib(next, final);
    if (final) setSelectedId(null);
  };

  const removePoint = (id: string) => {
    const pts = { ...calib.points };
    delete pts[id];
    updateCalib({ ...calib, points: pts });
    if (selectedId === id) setSelectedId(null);
  };

  const setField = (L: number, W: number) => updateCalib({ ...calib, fieldL: L, fieldW: W });

  const history = Object.values(store.systems[own]?.videos ?? {}).filter((v) => Object.keys(v.calibration.points).length);

  return (
    <div className="flex flex-col gap-4">
      {/* encabezado + fases */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-snow sm:text-3xl">
            Video-análisis <span className="font-mono text-cyan-neon">{own}</span>
          </h2>
          <p className="text-[13px] text-zinc-400">El video se procesa en tu navegador y no se sube a ningún servidor.</p>
        </div>
        <ol className="flex flex-wrap gap-2">
          {PHASES.map((p) => (
            <li key={p.n} className={'flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] ' +
              (p.ready ? 'border-cyan-neon/70 text-snow shadow-neon' : 'border-steel text-zinc-500')}>
              <span className={'font-mono font-semibold ' + (p.ready ? 'text-cyan-neon' : '')}>Fase {p.n}</span>
              {p.label}
              {!p.ready && <span className="text-zinc-600">· próximamente</span>}
            </li>
          ))}
        </ol>
      </div>

      {!file ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <label
            htmlFor="video-file"
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); openFile(e.dataTransfer.files?.[0]); }}
            className={'glass flex min-h-[320px] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-8 text-center transition ' +
              (dragOver ? 'border-cyan-neon bg-cyan-neon/5' : 'border-steel hover:border-cyan-neon/60')}
          >
            <svg viewBox="0 0 120 80" className="w-48 max-w-full" aria-hidden>
              <rect x="4" y="8" width="112" height="64" rx="6" fill="#141418" stroke="#27272A" />
              <path d="M22 62 L40 22 H80 L98 62 Z" fill="none" stroke="#00F0FF" strokeWidth="1.5" />
              <path d="M60 22 V62 M48 62 L52 50 H68 L72 62" fill="none" stroke="#00F0FF" strokeWidth="1" opacity=".7" />
              <ellipse cx="60" cy="40" rx="8" ry="4" fill="none" stroke="#00F0FF" strokeWidth="1" opacity=".7" />
              {[[34, 48], [50, 36], [70, 44], [84, 52], [58, 56]].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="2.2" fill={i % 2 ? '#FF2A85' : '#39FF14'} />
              ))}
            </svg>
            <div>
              <p className="font-display text-xl font-semibold text-snow">Subí el video del partido</p>
              <p className="mt-1 text-sm text-zinc-400">Arrastralo acá o tocá para elegirlo · MP4 (recomendado), MOV o WEBM</p>
            </div>
            <span className="btn-primary"><Icon name="upload" />Elegir video</span>
            <input ref={inputRef} id="video-file" type="file" accept="video/*,.mp4,.mov,.m4v,.webm" className="hidden"
              onChange={(e) => openFile(e.target.files?.[0])} />
            {error && <p className="text-sm text-magenta-neon">{error}</p>}
          </label>

          <div className="glass flex flex-col gap-3 rounded-2xl p-5 text-sm text-zinc-300">
            <h3 className="font-display text-lg font-semibold text-snow">Para un buen resultado</h3>
            <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-cyan-neon">
              <li>Plano abierto y <b className="text-snow">cámara fija</b>: la calibración vale para todo el video mientras la cámara no se mueva ni haga zoom.</li>
              <li>Que se vean al menos 4 puntos de referencia bien separados (esquinas, línea media, vértices de las áreas, punto penal).</li>
              <li>Cuanto más alta la cámara, mejor la precisión en metros.</li>
            </ul>
            {history.length > 0 && (
              <div className="mt-2 border-t border-steel pt-3">
                <p className="mb-2 text-[13px] text-zinc-400">Videos ya calibrados en {own}: volvé a abrir el mismo archivo y su calibración se recupera sola.</p>
                <ul className="flex flex-col gap-1">
                  {history.map((v) => (
                    <li key={v.meta.key} className="flex items-center gap-2 font-mono text-[13px] text-zinc-300">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-lime-neon" />
                      <span className="truncate">{v.meta.name}</span>
                      <span className="ml-auto shrink-0 text-zinc-500">{Object.keys(v.calibration.points).length} ptos</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className={'grid gap-4 ' + (mode === 'board' ? 'xl:grid-cols-2' : 'xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]')}>
          {/* reproductor */}
          <section className="glass flex min-w-0 flex-col gap-3 rounded-2xl p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-mono text-[13px] text-zinc-400" title={file.name}>{file.name}</p>
              <button onClick={() => setOverlay((o) => !o)} disabled={!H}
                className={'flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition disabled:opacity-40 ' +
                  (overlay && H ? 'border-cyan-neon/60 text-cyan-neon' : 'border-steel text-zinc-300')}>
                <Icon name="grid" className="h-3.5 w-3.5" />Calco de cancha
              </button>
              <button onClick={() => { setFile(null); setMeta(null); }} className="flex h-9 items-center gap-1.5 rounded-lg border border-steel px-2.5 text-[13px] text-zinc-300 hover:text-snow">
                <Icon name="upload" className="h-3.5 w-3.5" />Cambiar video
              </button>
            </div>
            <div className="inline-flex self-start rounded-xl border border-steel bg-graphite/70 p-1" role="tablist" aria-label="Paso">
              {([['calib', '1 · Calibración'], ['players', '2 · Jugadores'], ['board', '3 · Pizarra y métricas']] as const).map(([m, label]) => (
                <button key={m} role="tab" aria-selected={mode === m} disabled={(m !== 'calib' && !H) || !!run}
                  onClick={() => { setMode(m); setSelectedId(null); setPlacing(null); }}
                  title={m !== 'calib' && !H ? 'Primero calibrá la cancha' : undefined}
                  className={'h-9 rounded-lg px-3 text-sm font-medium transition disabled:opacity-40 ' +
                    (mode === m ? 'bg-cyan-neon/10 text-cyan-neon shadow-neon' : 'text-zinc-400 hover:text-snow')}>
                  {label}
                </button>
              ))}
            </div>
            <p className="rounded-lg border border-steel bg-void/60 px-3 py-2 text-sm text-zinc-300" role="status">{mode === 'players' ? playersInstruction : mode === 'board' ? boardInstruction : instruction}</p>
            {error ? (
              <p className="rounded-lg border border-magenta-neon/60 p-4 text-sm text-magenta-neon">{error}</p>
            ) : (
              <VideoStage
                src={file.url}
                points={calib.points}
                shortLabels={shortLabels}
                selectedId={selectedId}
                badIds={badIds}
                img2pitch={H}
                pitch2img={Hinv}
                polylines={polylines}
                showOverlay={overlay}
                onMeta={(m) => {
                  const mm = { key: file.key, name: file.name, size: file.size, ...m };
                  setMeta(mm);
                }}
                onPoint={onPoint}
                onSelect={(id) => setSelectedId(id)}
                onProbe={setProbe}
                layer={layer}
                onVideo={(v) => { if (videoEl.current !== v) { videoEl.current = v; setVidReady((n) => n + 1); } }}
                onTime={setTime}
                onError={() => setError('Tu navegador no puede reproducir este video. Convertilo a MP4 (H.264) e intentá de nuevo.')}
              />
            )}
          </section>

          {mode === 'board' ? (
            <aside className="glass flex min-w-0 flex-col gap-3 rounded-2xl p-3 sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mr-auto font-display text-lg font-semibold text-snow">Pizarra 2D en vivo</h3>
                {(['own', 'rival'] as const).map((team) => (
                  <button key={team} disabled={!!run} onClick={() => setPlacing((pl) => (pl === team ? null : team))}
                    className={'flex h-9 items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium transition disabled:opacity-40 ' +
                      (placing === team
                        ? team === 'own' ? 'border-cyan-neon bg-cyan-neon/10 text-cyan-neon shadow-neon' : 'border-magenta-neon bg-magenta-neon/10 text-magenta-neon shadow-magenta'
                        : 'border-steel bg-graphite/70 text-zinc-300 hover:text-snow')}>
                    <span className={'h-2.5 w-2.5 rounded-full border-2 ' + (team === 'own' ? 'border-cyan-neon bg-snow' : 'border-magenta-neon bg-steel')} />
                    {placing === team ? 'Terminar de marcar' : team === 'own' ? '+ Propio' : '+ Rival'}
                  </button>
                ))}
              </div>
              {run && <TrackProgress run={run} onStop={() => { stopRef.current = true; }} />}
              {!run && lastResult && <p className="text-[13px] text-lime-neon">{lastResult}</p>}
              <LiveBoard L={calib.fieldL} W={calib.fieldW} polylines={polylines} time={time} getPositions={getPositions} />
            </aside>
          ) : mode === 'players' ? (
            <aside className="glass flex min-w-0 flex-col gap-3 rounded-2xl p-3 sm:p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-snow">Jugadores</h3>
                <span className="font-mono text-[13px] text-zinc-400">{visibleIds.size} en pantalla</span>
              </div>
              <CalibrationPitch
                L={calib.fieldL} W={calib.fieldW} marks={[]} polylines={polylines} placed={new Set()} selectedId={null}
                badIds={new Set()} probe={probe} onSelect={() => undefined}
                dots={dots} onDot={(id) => setPSel((s) => (s === id ? null : id))}
              />
              <PlayersPanel
                players={players}
                time={time}
                visibleIds={visibleIds}
                selectedId={pSel}
                placing={placing}
                run={run}
                duration={trackDur}
                lastResult={lastResult}
                onPlace={setPlacing}
                onSelect={setPSel}
                onDelete={(id) => { setPlayers((ps) => ps.filter((x) => x.id !== id)); setPSel(null); }}
                onClearFrom={(id) => {
                  const k = stepOf(time);
                  setPlayers((ps) => ps.map((pl) => pl.id !== id ? pl : {
                    ...pl, lostAt: undefined,
                    samples: Object.fromEntries(Object.entries(pl.samples).filter(([kk]) => +kk <= k)),
                  }));
                }}
                onNum={(id, n) => setPlayers((ps) => ps.map((pl) => (pl.id === id ? { ...pl, num: n } : pl)))}
                onSize={(id, sz) => setPlayers((ps) => ps.map((pl) => (pl.id === id ? { ...pl, size: sz } : pl)))}
                onDuration={setTrackDur}
                onTrack={() => void startTracking()}
                autoTrack={autoTrack}
                onAutoTrack={setAutoTrack}
                onStop={() => { stopRef.current = true; }}
                onDeleteAll={() => { setPlayers([]); setPSel(null); }}
              />
            </aside>
          ) : (
          <aside className="glass flex min-w-0 flex-col gap-3 rounded-2xl p-3 sm:p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-snow">Calibración de cancha</h3>
              <span className="font-mono text-[13px] text-zinc-400">{placedIds.length} puntos</span>
            </div>
            <CalibrationPitch
              L={calib.fieldL}
              W={calib.fieldW}
              marks={marks}
              polylines={polylines}
              placed={new Set(placedIds)}
              selectedId={selectedId}
              badIds={badIds}
              probe={probe}
              onSelect={(id) => setSelectedId((s) => (s === id ? null : id))}
            />
            <p className="text-[13px] text-zinc-500">
              Elegí los puntos tal como se ven en el video: el lado izquierdo del video corresponde al lado izquierdo de esta cancha.
            </p>
            {quality && <p className={'text-sm font-medium ' + quality.c}>{quality.t}</p>}
            {saveFailed && <p className="text-sm text-magenta-neon">No se pudo guardar la calibración en este navegador.</p>}

            {placedIds.length > 0 && (
              <ul className="flex flex-col divide-y divide-steel/70 rounded-lg border border-steel">
                {placedIds.map((id, i) => (
                  <li key={id} className={'flex items-center gap-2 px-3 py-1.5 text-[13px] ' + (id === selectedId ? 'bg-magenta-neon/10' : '')}>
                    <button onClick={() => setSelectedId(id)} className="min-w-0 flex-1 truncate text-left text-zinc-300 hover:text-snow">
                      {shortLabels[id]}
                    </button>
                    {placedIds.length >= 5 && errs[i] !== undefined && (
                      <span className={'font-mono ' + (errs[i] > BAD_M ? 'text-[#FFB020]' : 'text-zinc-500')}>{errs[i].toFixed(2)} m</span>
                    )}
                    <button onClick={() => removePoint(id)} aria-label={`Quitar ${shortLabels[id]}`}
                      className="grid h-8 w-8 place-items-center rounded-md text-zinc-500 hover:text-magenta-neon">
                      <Icon name="close" className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-end gap-2 border-t border-steel pt-3">
              <label className="flex flex-col gap-1 text-[13px] text-zinc-400">
                Medidas de la cancha
                <select id="field-preset" value={`${calib.fieldL}x${calib.fieldW}`}
                  onChange={(e) => { const [L, W] = e.target.value.split('x').map(Number); if (L) setField(L, W); }}
                  className="h-10 rounded-lg border border-steel bg-graphite px-2 text-base text-snow">
                  {!FIELD_PRESETS.some((p) => p.L === calib.fieldL && p.W === calib.fieldW) && (
                    <option value={`${calib.fieldL}x${calib.fieldW}`}>{calib.fieldL} × {calib.fieldW} (personalizada)</option>
                  )}
                  {FIELD_PRESETS.map((p) => <option key={p.label} value={`${p.L}x${p.W}`}>{p.label}</option>)}
                </select>
              </label>
              <NumField id="field-l" label="Largo (m)" value={calib.fieldL} min={60} max={130} onChange={(L) => setField(L, calib.fieldW)} />
              <NumField id="field-w" label="Ancho (m)" value={calib.fieldW} min={30} max={100} onChange={(W) => setField(calib.fieldL, W)} />
            </div>
            <button
              onClick={() => { updateCalib({ ...calib, points: {} }); setSelectedId(null); }}
              disabled={!placedIds.length}
              className="btn-ghost self-start disabled:opacity-40">
              <Icon name="trash" />Borrar calibración
            </button>
          </aside>
          )}
        </div>
      )}
    </div>
  );
}

function NumField({ id, label, value, min, max, onChange }: { id: string; label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => setTxt(String(value)), [value]);
  const commit = () => {
    const n = Math.round(+txt.replace(',', '.') * 10) / 10;
    if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
    else setTxt(String(value));
  };
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-[13px] text-zinc-400">
      {label}
      <input id={id} inputMode="decimal" value={txt} onChange={(e) => setTxt(e.target.value)} onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
        className="h-10 w-20 rounded-lg border border-steel bg-graphite px-2 text-base text-snow focus:border-cyan-neon/70 focus:outline-none" />
    </label>
  );
}

function TrackProgress({ run, onStop }: { run: TrackRun; onStop: () => void }) {
  const pct = Math.round(((run.k - run.k0) / Math.max(1, run.k1 - run.k0)) * 100);
  return (
    <div className="flex items-center gap-3 rounded-xl border border-cyan-neon/40 bg-void/60 px-3 py-2" role="status">
      <span className="text-sm text-snow">Siguiendo jugadores…</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-steel">
        <div className="h-full bg-cyan-neon shadow-[0_0_10px_#00F0FF]" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-[13px] text-zinc-400">{pct}%</span>
      <button onClick={onStop} className="text-[13px] font-medium text-magenta-neon hover:underline">Detener</button>
    </div>
  );
}
