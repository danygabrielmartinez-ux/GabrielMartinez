import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppData, BoardKind, BoardState, OwnSystem, RivalSystem, VideoLibrary } from './lib/types';
import { OWN_SYSTEMS, RIVAL_SYSTEMS, matchupKey } from './lib/types';
import { basePlayers } from './lib/formations';
import { freshData, localStorageAdapter, normalize, seedExample, type StorageAdapter } from './lib/storage';
import { TacticalBoard, type History } from './components/TacticalBoard';
import { DataModal } from './components/DataModal';
import { Icon } from './components/Icon';
import { VideoMoments } from './components/moments/VideoMoments';
import { Ejercicios } from './components/ejercicios/Ejercicios';
import { bibliotecaVacia } from './lib/ejercicios/biblioteca';
import type { BibliotecaEjercicios } from './lib/ejercicios/types';
import { SET_PIECES, emptySetPieces, setPiecePlayers, setPieceTouched, type SetPieceKind } from './lib/setPieces';

// Cambiar aquí por un adaptador en la nube (ver lib/cloudAdapter.example.ts)
const storage: StorageAdapter = localStorageAdapter;
const UI_KEY = 'modelo-de-juego:ui';
const VIEW_KEY = 'modelo-de-juego:vista';
type View = 'pizarras' | 'abp' | 'video' | 'ejercicios';

const BOARDS: { kind: BoardKind; title: string; subtitle: string; presets: string[] }[] = [
  {
    kind: 'salida',
    title: 'Salida desde el arco propio',
    subtitle: 'Inicio y progresión desde campo propio',
    presets: ['Hombre libre', 'Superioridades por sector', 'Zona objetivo', 'Plan B (salida larga)'],
  },
  {
    kind: 'presion',
    title: 'Presión a la salida rival',
    subtitle: 'Saltos de presión y bloqueo de líneas de pase',
    presets: ['Triggers de presión', 'Orientación', 'Zona de trampa', 'Coberturas'],
  },
  {
    kind: 'defensiva',
    title: 'Fase defensiva',
    subtitle: 'Bloque propio, basculaciones y coberturas ante el ataque rival',
    presets: ['Altura del bloque', 'Basculación', 'Marcas y vigilancias', 'Defensa del área'],
  },
  {
    kind: 'ofensiva',
    title: 'Fase ofensiva',
    subtitle: 'Ataque posicional y finalización en campo rival',
    presets: ['Ocupación de carriles', 'Desmarques de ruptura', 'Zona de finalización', 'Vigilancias (contraataque)'],
  },
];

const isTouched = (own: OwnSystem, rival: RivalSystem, kind: BoardKind, b: BoardState) => {
  if (b.strokes.length || b.texts.length || Object.keys(b.zones).length || b.notes.trim()) return true;
  const base = basePlayers(own, rival, kind);
  return b.players.some((p, i) => !base[i] || Math.abs(p.x - base[i].x) > 0.05 || Math.abs(p.y - base[i].y) > 0.05);
};

const loadUI = (): { own: OwnSystem; rival: RivalSystem } => {
  try {
    const u = JSON.parse(localStorage.getItem(UI_KEY) || '{}');
    if (OWN_SYSTEMS.includes(u.own) && RIVAL_SYSTEMS.includes(u.rival)) return u;
  } catch { /* noop */ }
  return { own: '4-3-3', rival: '4-4-2' };
};

export default function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [{ own, rival }, setSel] = useState(loadUI);
  const [status, setStatus] = useState<{ s: 'idle' | 'saving' | 'saved' | 'error'; at?: Date }>({ s: 'idle' });
  const [modal, setModal] = useState<'export' | 'import' | null>(null);
  const [view, setView] = useState<View>(() => {
    try { const v = localStorage.getItem(VIEW_KEY); return v === 'video' || v === 'abp' || v === 'ejercicios' ? v : 'pizarras'; } catch { return 'pizarras'; }
  });
  useEffect(() => { try { localStorage.setItem(VIEW_KEY, view); } catch { /* noop */ } }, [view]);
  const histories = useRef(new Map<string, History>());
  const dirty = useRef(false);

  // carga inicial
  useEffect(() => {
    storage.load().then((d) => setData(d ? normalize(d) : seedExample(freshData())));
  }, []);

  // guardado automático (debounce)
  useEffect(() => {
    if (!data || !dirty.current) return;
    setStatus({ s: 'saving' });
    const t = setTimeout(() => {
      storage.save(data).then(
        () => setStatus({ s: 'saved', at: new Date() }),
        () => setStatus({ s: 'error' }),
      );
    }, 350);
    return () => clearTimeout(t);
  }, [data]);

  useEffect(() => {
    try { localStorage.setItem(UI_KEY, JSON.stringify({ own, rival })); } catch { /* noop */ }
  }, [own, rival]);

  const key = matchupKey(own, rival);

  const updateBoard = useCallback(
    (kind: BoardKind, next: BoardState) => {
      dirty.current = true;
      setData((d) => {
        if (!d) return d;
        const m = d.matchups[key];
        const boards = { ...m.boards, [kind]: next };
        const touched = (Object.keys(boards) as BoardKind[]).some((k) => isTouched(m.own, m.rival, k, boards[k]));
        const now = new Date().toISOString();
        return { ...d, updatedAt: now, matchups: { ...d.matchups, [key]: { ...m, boards, touched, updatedAt: now } } };
      });
    },
    [key],
  );

  const updateEjercicios = useCallback((fn: (b: BibliotecaEjercicios) => BibliotecaEjercicios) => {
    dirty.current = true;
    setData((d) => (d ? { ...d, updatedAt: new Date().toISOString(), ejercicios: fn(d.ejercicios ?? bibliotecaVacia()) } : d));
  }, []);

  const updateVideo = useCallback(
    (fn: (lib: VideoLibrary) => VideoLibrary) => {
      dirty.current = true;
      setData((d) => {
        if (!d) return d;
        const lib = fn(d.video?.[own] ?? {});
        return { ...d, updatedAt: new Date().toISOString(), video: { ...(d.video ?? {}), [own]: lib } };
      });
    },
    [own],
  );

  const updateSetPiece = useCallback(
    (kind: SetPieceKind, next: BoardState) => {
      dirty.current = true;
      setData((d) => {
        if (!d) return d;
        const cur = d.abp?.[own] ?? emptySetPieces();
        return { ...d, updatedAt: new Date().toISOString(), abp: { ...(d.abp ?? {}), [own]: { ...cur, [kind]: next } } };
      });
    },
    [own],
  );

  const history = (kind: BoardKind) => {
    const k = `${key}/${kind}`;
    return historyFor(k);
  };
  const historyFor = (k: string) => {
    if (!histories.current.has(k)) histories.current.set(k, { past: [], future: [] });
    return histories.current.get(k)!;
  };

  if (!data) {
    return <div className="grid min-h-full place-items-center font-display text-zinc-400">Cargando Staff Room…</div>;
  }

  const m = data.matchups[key];
  const abp = data.abp?.[own];
  const savedCount = (o: OwnSystem) => RIVAL_SYSTEMS.filter((r) => data.matchups[matchupKey(o, r)].touched).length;
  const updated = new Date(m.updatedAt);
  const hhmm = (d: Date) => d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="min-h-full">
      {/* encabezado */}
      <header className="z-40 border-b lg:sticky lg:top-0 border-steel/80 bg-void/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <Logo />
          <h1 className="font-display text-xl font-bold leading-tight tracking-tight text-snow sm:text-2xl">
            Staff Room <span className="text-zinc-500">-</span> CT Gabriel Martínez
          </h1>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SaveBadge status={status} hhmm={hhmm} />
            <button onClick={() => setModal('export')} className="btn-ghost"><Icon name="download" />Exportar</button>
            <button onClick={() => setModal('import')} className="btn-ghost"><Icon name="upload" />Importar</button>
          </div>
        </div>

        {/* pestañas de sistema propio */}
        <nav className="mx-auto flex max-w-[1680px] gap-1 overflow-x-auto px-4 sm:px-6" aria-label="Sistema propio">
          {OWN_SYSTEMS.map((o) => (
            <button key={o} onClick={() => setSel({ own: o, rival })} aria-current={o === own}
              className={'tab relative flex h-12 shrink-0 items-center gap-2 px-4 text-[15px] font-medium transition ' +
                (o === own ? 'text-snow' : 'text-zinc-400 hover:text-snow')}>
              <span className="hidden sm:inline">Sistema Propio:</span> <span className={'font-mono font-semibold ' + (o === own ? 'text-cyan-neon' : '')}>{o}</span>
              <span className="rounded-full border border-steel px-2 py-0.5 font-mono text-[12px] text-zinc-400">{savedCount(o)}/{RIVAL_SYSTEMS.length}</span>
              {o === own && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-cyan-neon shadow-[0_0_12px_#00F0FF]" />}
            </button>
          ))}
        </nav>
      </header>

      {/* vista dentro del sistema: pizarras de fases de juego o video-análisis */}
      <div className="mx-auto max-w-[1680px] px-4 pt-4 sm:px-6">
        <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-steel bg-graphite/70 p-1" role="tablist" aria-label="Vista">
          {([['pizarras', 'Fases de juego'], ['abp', 'ABP · Balón parado'], ['video', 'Análisis de video'], ['ejercicios', 'Ejercicios']] as const).map(([v, label]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={'h-10 shrink-0 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition ' +
                (view === v ? 'bg-cyan-neon/10 text-cyan-neon shadow-neon' : 'text-zinc-400 hover:text-snow')}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {view === 'abp' && (
        <main className="mx-auto max-w-[1680px] px-4 py-5 sm:px-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-semibold text-snow sm:text-3xl">
                Acciones a balón parado <span className="font-mono text-cyan-neon">{own}</span>
              </h2>
              <p className="text-[13px] text-zinc-400">Fichas, flechas, zonas y notas para cada pelota parada. Atacamos hacia la derecha: las “a favor” se juegan sobre el arco rival y las “en contra” sobre el nuestro.</p>
            </div>
          </div>
          <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Pelotas paradas">
            {SET_PIECES.map((sp, i) => {
              const has = !!abp && setPieceTouched(sp.kind, abp[sp.kind]);
              return (
                <button key={sp.kind}
                  onClick={() => document.getElementById(`abp-${sp.kind}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-steel bg-graphite/60 px-3 text-sm text-zinc-300 transition hover:border-cyan-neon/60 hover:text-snow">
                  <span className={'font-mono font-semibold ' + (sp.kind.endsWith('favor') ? 'text-lime-neon' : 'text-magenta-neon')}>{i + 1}</span>
                  {sp.title}
                  {has && <span className="h-2 w-2 rounded-full bg-lime-neon shadow-[0_0_8px_#39FF14]" />}
                </button>
              );
            })}
          </nav>
          <div className="grid gap-5 2xl:grid-cols-2">
            {SET_PIECES.map((sp, i) => (
              <div key={sp.kind} id={`abp-${sp.kind}`} className="min-w-0 scroll-mt-4 lg:scroll-mt-[150px]">
                <TacticalBoard
                  key={`abp/${own}/${sp.kind}`}
                  kind={sp.kind}
                  index={i + 1}
                  title={sp.title}
                  subtitle={sp.subtitle}
                  value={(abp ?? emptySetPieces())[sp.kind]}
                  base={setPiecePlayers(sp.kind)}
                  history={historyFor(`abp/${own}/${sp.kind}`)}
                  onChange={(next) => updateSetPiece(sp.kind, next)}
                  notePresets={sp.presets}
                />
              </div>
            ))}
          </div>
        </main>
      )}

      {view === 'ejercicios' && (
        <main className="mx-auto max-w-[1680px] px-4 py-5 sm:px-6">
          <Ejercicios biblioteca={data.ejercicios ?? bibliotecaVacia()} onChange={updateEjercicios} sistemaActual={own} />
        </main>
      )}

      <div className={'mx-auto max-w-[1680px] px-4 py-5 sm:px-6 ' + (view === 'video' ? '' : 'hidden')}>
        <VideoMoments own={own} library={data.video?.[own] ?? {}} onChange={updateVideo} />
      </div>

      <div className={'mx-auto grid max-w-[1680px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] ' + (view === 'pizarras' ? '' : 'hidden')}>
        {/* selector de sistema rival */}
        <aside className="lg:sticky lg:top-[132px] lg:self-start">
          <h2 className="mb-2 font-display text-sm font-semibold text-zinc-400">Sistema rival</h2>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
            {RIVAL_SYSTEMS.map((r) => {
              const mm = data.matchups[matchupKey(own, r)];
              const active = r === rival;
              return (
                <button key={r} onClick={() => setSel({ own, rival: r })} aria-current={active}
                  className={'flex h-11 shrink-0 items-center gap-3 rounded-xl border px-3.5 text-left transition lg:w-full ' +
                    (active ? 'border-cyan-neon/80 bg-cyan-neon/[.07] shadow-neon' : 'border-steel bg-graphite/60 hover:border-zinc-500')}>
                  <span className="text-[13px] text-zinc-500">vs</span>
                  <span className={'font-mono text-[15px] font-semibold ' + (active ? 'text-cyan-neon' : 'text-snow')}>{r}</span>
                  <span className="ml-auto pl-2">
                    {mm.touched ? (
                      <span className="block h-2.5 w-2.5 rounded-full bg-lime-neon shadow-[0_0_10px_#39FF14]" title="Estrategia guardada" />
                    ) : (
                      <span className="block h-2.5 w-2.5 rounded-full border border-zinc-600" title="Sin estrategia" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 hidden items-center gap-2 text-[13px] text-zinc-500 lg:flex">
            <span className="h-2 w-2 rounded-full bg-lime-neon" /> con estrategia guardada
          </p>
        </aside>

        {/* enfrentamiento */}
        <main className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-center gap-3 font-mono text-3xl font-semibold sm:text-4xl">
              <span className="text-cyan-neon drop-shadow-[0_0_14px_rgba(0,240,255,.45)]">{own}</span>
              <span className="font-display text-lg text-zinc-500">vs</span>
              <span className="text-snow">{rival}</span>
            </div>
            <p className="text-[13px] text-zinc-400">
              {m.touched ? `Última edición ${updated.toLocaleDateString('es-AR')} · ${hhmm(updated)}` : 'Formaciones base — empezá a planificar'}
            </p>
          </div>

          {/* accesos rápidos a las 4 pizarras */}
          <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Pizarras">
            {BOARDS.map((b, i) => {
              const bd = m.boards[b.kind];
              const has = isTouched(own, rival, b.kind, bd);
              return (
                <button key={b.kind}
                  onClick={() => document.getElementById(`pizarra-${b.kind}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-steel bg-graphite/60 px-3 text-sm text-zinc-300 transition hover:border-cyan-neon/60 hover:text-snow">
                  <span className="font-mono font-semibold text-cyan-neon">P{i + 1}</span>
                  {b.title}
                  {has && <span className="h-2 w-2 rounded-full bg-lime-neon shadow-[0_0_8px_#39FF14]" />}
                </button>
              );
            })}
          </nav>

          <div className="grid gap-5 2xl:grid-cols-2">
            {BOARDS.map((b, i) => (
              <div key={b.kind} id={`pizarra-${b.kind}`} className="min-w-0 scroll-mt-4 lg:scroll-mt-[150px]">
              <TacticalBoard
                key={`${key}/${b.kind}`}
                kind={b.kind}
                index={i + 1}
                title={b.title}
                subtitle={b.subtitle}
                value={m.boards[b.kind]}
                base={basePlayers(own, rival, b.kind)}
                history={history(b.kind)}
                onChange={(next) => updateBoard(b.kind, next)}
                notePresets={b.presets}
              />
              </div>
            ))}
          </div>
        </main>
      </div>

      <footer className={'mx-auto max-w-[1680px] px-4 pb-8 pt-2 text-[13px] text-zinc-500 sm:px-6 ' + (view === 'video' || view === 'ejercicios' ? 'hidden' : '')}>
        El equipo propio ataca hacia la derecha · Z1–Z4 primer cuarto (arco propio) → Z13–Z16 último cuarto · Se guarda en este navegador; usá Exportar como respaldo.
      </footer>

      {modal && (
        <DataModal mode={modal} data={data} onClose={() => setModal(null)}
          onImport={(d) => { dirty.current = true; histories.current.clear(); setData(d); }} />
      )}
    </div>
  );
}

function SaveBadge({ status, hhmm }: { status: { s: string; at?: Date }; hhmm: (d: Date) => string }) {
  const map = {
    idle: { c: 'bg-lime-neon', t: 'Guardado automáticamente' },
    saving: { c: 'bg-cyan-neon animate-pulse', t: 'Guardando…' },
    saved: { c: 'bg-lime-neon', t: `Guardado automáticamente · ${status.at ? hhmm(status.at) : ''}` },
    error: { c: 'bg-magenta-neon', t: 'No se pudo guardar — exportá un respaldo' },
  } as const;
  const v = map[status.s as keyof typeof map];
  return (
    <span className="flex h-10 items-center gap-2 rounded-lg border border-steel bg-graphite/70 px-3 text-[13px] text-zinc-300" role="status">
      <span className={'h-2 w-2 rounded-full ' + v.c} />
      {v.t}
    </span>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden>
      <rect x="1" y="1" width="38" height="38" rx="9" fill="#141418" stroke="#00F0FF" strokeOpacity=".7" />
      <path d="M8 13h24v14H8zM20 13v14" fill="none" stroke="#FAFAFA" strokeOpacity=".6" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="3.2" fill="none" stroke="#FAFAFA" strokeOpacity=".6" strokeWidth="1.2" />
      <path d="M11 24 Q17 12 28 16" fill="none" stroke="#00F0FF" strokeWidth="2" strokeLinecap="round" />
      <circle cx="11" cy="24" r="2" fill="#FAFAFA" />
      <circle cx="29" cy="16" r="2" fill="#FF2A85" />
    </svg>
  );
}
