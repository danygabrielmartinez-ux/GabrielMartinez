import { useEffect, useMemo, useRef, useState } from 'react';
import type { OwnSystem, Pt } from '../../lib/types';
import { invert3, reprojectionErrors, solveHomography, wellPosed } from '../../lib/video/homography';
import { FIELD_PRESETS, landmarks, pitchPolylines } from '../../lib/video/landmarks';
import {
  emptyCalibration, loadVideoStore, saveVideoStore, videoKey,
  type Calibration, type VideoMeta, type VideoStoreData,
} from '../../lib/video/videoStore';
import { VideoStage } from './VideoStage';
import { CalibrationPitch } from './CalibrationPitch';
import { Icon } from '../Icon';

const BAD_M = 1.5;   // error por punto (m) a partir del cual se marca para revisar

const PHASES = [
  { n: 1, label: 'Video y calibración', ready: true },
  { n: 2, label: 'Seguimiento de jugadores', ready: false },
  { n: 3, label: 'Pizarra 2D y métricas', ready: false },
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
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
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
            <p className="rounded-lg border border-steel bg-void/60 px-3 py-2 text-sm text-zinc-300" role="status">{instruction}</p>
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
                onError={() => setError('Tu navegador no puede reproducir este video. Convertilo a MP4 (H.264) e intentá de nuevo.')}
              />
            )}
          </section>

          {/* panel de calibración */}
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
