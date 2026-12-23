import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fmtReloj, pitido, prepararAudio, silbato, type Tramo } from '../../lib/ejercicios/campo';
import { ROL_INFO } from '../../lib/ejercicios/sesiones';
import { FASE_INFO } from '../../lib/ejercicios/catalogos';
import { reparto } from '../../lib/ejercicios/biblioteca';
import { MiniCancha } from './MiniCancha';
import { Icon } from '../Icon';

interface Props {
  titulo: string;
  tramos: Tramo[];
  onCerrar: () => void;
  onEvaluar?: () => void;          // botón «Evaluar ahora» al terminar
}

type Pestana = 'consignas' | 'reglas' | 'pizarra';
const SOL_KEY = 'modelo-de-juego:campo:sol';
const SONIDO_KEY = 'modelo-de-juego:campo:sonido';

/**
 * Pantalla completa para usar en la cancha: cronómetro grande por series (trabajo / pausa),
 * silbato y vibración, consignas, reglas y pizarra. El reloj se basa en la hora real,
 * así no se atrasa si el teléfono pone la pestaña en segundo plano.
 */
export function ModoCampo({ titulo, tramos, onCerrar, onEvaluar }: Props) {
  const [idx, setIdx] = useState(0);
  const [corriendo, setCorriendo] = useState(false);
  const [restante, setRestante] = useState((tramos[0]?.seg ?? 0) * 1000);
  const [esperaBloque, setEsperaBloque] = useState(false);       // pausa automática entre bloques de la sesión
  const [terminado, setTerminado] = useState(false);
  const [pestana, setPestana] = useState<Pestana>('consignas');
  const [sol, setSol] = useState(() => localStorage.getItem(SOL_KEY) === '1');
  const [sonido, setSonido] = useState(() => localStorage.getItem(SONIDO_KEY) !== '0');
  const finEn = useRef(0);
  const ultimoSeg = useRef(-1);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  const t = tramos[idx];
  const sig = tramos[idx + 1];
  const bloques = useMemo(() => [...new Set(tramos.map((x) => x.bloque))], [tramos]);
  const variosBloques = bloques.length > 1;

  // ── bloqueo de pantalla y scroll ────────────────────────────────────────
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; void wake.current?.release().catch(() => {}); };
  }, []);
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    if (corriendo && nav.wakeLock && !wake.current) nav.wakeLock.request('screen').then((w) => { wake.current = w; }).catch(() => {});
    if (!corriendo && wake.current) { void wake.current.release().catch(() => {}); wake.current = null; }
  }, [corriendo]);
  useEffect(() => { localStorage.setItem(SOL_KEY, sol ? '1' : '0'); }, [sol]);
  useEffect(() => { localStorage.setItem(SONIDO_KEY, sonido ? '1' : '0'); }, [sonido]);

  // ── cambio de tramo ─────────────────────────────────────────────────────
  const irA = useCallback((i: number, seguir: boolean) => {
    if (i >= tramos.length) {
      setCorriendo(false); setRestante(0); setTerminado(true);
      if (sonido) { pitido(1320, 0.3); setTimeout(() => pitido(1320, 0.3), 380); setTimeout(() => pitido(1760, 0.8), 760); }
      return;
    }
    const nuevo = tramos[Math.max(0, i)];
    const cambiaBloque = tramos[idx] && nuevo.bloque !== tramos[idx].bloque;
    setIdx(Math.max(0, i));
    setTerminado(false);
    setRestante(nuevo.seg * 1000);
    ultimoSeg.current = -1;
    if (seguir && cambiaBloque) { setCorriendo(false); setEsperaBloque(true); return; }
    setEsperaBloque(false);
    if (seguir) {
      finEn.current = Date.now() + nuevo.seg * 1000;
      if (sonido) silbato(nuevo.tipo);
    }
  }, [tramos, idx, sonido]);

  // ── reloj ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!corriendo) return;
    const id = setInterval(() => {
      const r = finEn.current - Date.now();
      setRestante(r);
      const s = Math.ceil(r / 1000);
      if (s !== ultimoSeg.current) {
        ultimoSeg.current = s;
        if (sonido && s >= 1 && s <= 3) pitido(880, 0.1);
      }
      if (r <= 0) irA(idx + 1, true);
    }, 100);
    return () => clearInterval(id);
  }, [corriendo, idx, irA, sonido]);

  const playPausa = () => {
    prepararAudio();
    if (terminado) { irA(0, false); return; }
    if (corriendo) { setCorriendo(false); return; }
    finEn.current = Date.now() + restante;
    if (sonido && (restante === t.seg * 1000 || esperaBloque)) silbato(t.tipo);
    setEsperaBloque(false);
    setCorriendo(true);
  };

  // atajos de teclado: espacio = play/pausa, flechas = anterior/siguiente
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ') { e.preventDefault(); playPausa(); }
      else if (e.key === 'ArrowRight') irA(idx + 1, corriendo);
      else if (e.key === 'ArrowLeft') irA(idx - 1, corriendo);
      else if (e.key === 'Escape') onCerrar();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!t) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-void p-6 text-center text-snow">
        <div><p className="mb-4 text-lg">No hay nada para cronometrar.</p><button onClick={onCerrar} className="btn-primary">Cerrar</button></div>
      </div>
    );
  }

  // ── cálculos de pantalla ────────────────────────────────────────────────
  const totalRestante = restante + tramos.slice(idx + 1).reduce((a, x) => a + x.seg * 1000, 0);
  const progreso = 1 - restante / (t.seg * 1000);
  const COLOR = { trabajo: '#39FF14', pausa: '#FFB020', libre: '#00F0FF' };
  const COLOR_SOL = { trabajo: '#0B7A00', pausa: '#B35C00', libre: '#006C80' };
  const col = (sol ? COLOR_SOL : COLOR)[terminado ? 'libre' : t.tipo];
  const fase = terminado ? 'TERMINADO' : t.tipo === 'trabajo' ? 'TRABAJO' : t.tipo === 'pausa' ? 'PAUSA' : 'BLOQUE';
  const e = t.ejercicio;
  const nBloque = bloques.indexOf(t.bloque) + 1;

  const fondo = sol ? 'bg-white text-black' : 'bg-void text-snow';
  const suave = sol ? 'text-zinc-600' : 'text-zinc-400';
  const borde = sol ? 'border-zinc-300' : 'border-steel';
  const boton = sol ? 'border-zinc-400 bg-zinc-100 text-black' : 'border-steel bg-graphite text-snow';

  const descTramo = (x: Tramo) => x.tipo === 'libre' ? x.titulo : `${x.tipo === 'trabajo' ? 'Trabajo' : 'Pausa'} ${x.serie}/${x.series}`;

  return (
    <div className={'fixed inset-0 z-50 flex flex-col overflow-y-auto ' + fondo} role="dialog" aria-modal aria-label="Modo Campo">
      {/* barra superior */}
      <div className={'flex items-center gap-2 border-b px-3 py-2 ' + borde}>
        <button onClick={onCerrar} className={'grid h-11 w-11 place-items-center rounded-lg border ' + boton} aria-label="Salir del Modo Campo"><Icon name="close" /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold leading-tight">{titulo}</p>
          {variosBloques && <p className={'truncate text-[13px] ' + suave}>Bloque {nBloque}/{bloques.length}{t.rol ? ` · ${ROL_INFO[t.rol].label}` : ''} · {t.titulo}</p>}
        </div>
        <button onClick={() => { prepararAudio(); setSonido(!sonido); }} aria-pressed={sonido} className={'h-11 rounded-lg border px-3 text-sm font-semibold ' + boton}>
          {sonido ? '🔊' : '🔇'}<span className="sr-only">Sonido</span>
        </button>
        <button onClick={() => setSol(!sol)} aria-pressed={sol} className={'h-11 rounded-lg border px-3 text-sm font-semibold ' + boton} title="Alto contraste para usar al sol">
          {sol ? 'Oscuro' : 'Sol'}
        </button>
      </div>

      <div className="grid flex-1 gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* cronómetro */}
        <section className="flex flex-col items-center justify-center gap-3 text-center" aria-label="Cronómetro">
          <p className="font-display text-2xl font-bold tracking-widest sm:text-3xl" style={{ color: col }} id="mc-fase">
            {fase}{!terminado && t.tipo !== 'libre' && <span className="ml-2 font-mono text-xl sm:text-2xl">· serie {t.serie}/{t.series}</span>}
          </p>
          <p className="font-mono font-bold leading-none tabular-nums" style={{ color: col, fontSize: 'clamp(84px, 24vw, 240px)' }} id="mc-reloj" aria-live="off">
            {fmtReloj(restante)}
          </p>
          <div className={'h-3 w-full max-w-xl overflow-hidden rounded-full ' + (sol ? 'bg-zinc-200' : 'bg-graphite')}>
            <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${Math.min(100, Math.max(0, progreso * 100))}%`, background: col }} />
          </div>
          <p className={'font-mono text-sm ' + suave}>Total restante {fmtReloj(totalRestante)}</p>

          {esperaBloque && (
            <p className="rounded-lg border-2 px-4 py-2 text-base font-semibold" style={{ borderColor: col, color: col }} role="status">
              Próximo bloque: {t.titulo}. Tocá ▶ cuando estén listos.
            </p>
          )}

          <div className="mt-1 flex items-center gap-3">
            <button onClick={() => irA(idx - 1, corriendo)} disabled={idx === 0} className={'grid h-16 w-16 place-items-center rounded-2xl border text-2xl disabled:opacity-30 ' + boton} aria-label="Anterior">⏮</button>
            <button onClick={playPausa} className="grid h-24 w-24 place-items-center rounded-full text-4xl font-bold text-black shadow-lg" style={{ background: col }}
              aria-label={terminado ? 'Reiniciar' : corriendo ? 'Pausar' : 'Empezar'} id="mc-play">
              {terminado ? '↺' : corriendo ? '❚❚' : '▶'}
            </button>
            <button onClick={() => irA(idx + 1, corriendo)} disabled={terminado} className={'grid h-16 w-16 place-items-center rounded-2xl border text-2xl disabled:opacity-30 ' + boton} aria-label="Siguiente">⏭</button>
          </div>
          <button onClick={() => { setCorriendo(false); irA(0, false); }} className={'text-sm underline ' + suave}>Reiniciar todo</button>
          {terminado && onEvaluar && (
            <button onClick={onEvaluar} className="h-14 rounded-2xl px-6 text-lg font-bold text-black" style={{ background: col }} id="mc-evaluar">
              ¿Cómo salió? Evaluar ahora
            </button>
          )}

          {sig && !terminado && (
            <p className={'text-base ' + suave}>
              Sigue: <b className={sol ? 'text-black' : 'text-snow'}>{sig.bloque !== t.bloque ? `${sig.titulo} · ` : ''}{descTramo(sig)} ({fmtReloj(sig.seg * 1000)})</b>
            </p>
          )}

          {/* línea de tiempo */}
          <div className="flex w-full max-w-xl gap-0.5" aria-hidden>
            {tramos.map((x, i) => (
              <div key={i} className="h-2 rounded-sm" style={{
                flexGrow: x.seg, flexBasis: 0,
                background: (sol ? COLOR_SOL : COLOR)[x.tipo],
                opacity: i < idx ? 0.25 : i === idx ? 1 : 0.55,
                outline: i === idx ? `2px solid ${sol ? '#000' : '#fff'}` : undefined,
              }} />
            ))}
          </div>
        </section>

        {/* información de la tarea */}
        <section className={'flex min-w-0 flex-col gap-3 rounded-2xl border p-3 ' + borde} aria-label="Información de la tarea">
          {e ? (
            <>
              <div>
                <p className="font-display text-xl font-semibold leading-tight">{t.titulo}</p>
                <p className={'text-sm ' + suave}>{FASE_INFO[e.config.fase]} · {reparto(e.config).texto} · {e.config.espacio.largo}×{e.config.espacio.ancho} m</p>
              </div>
              <div className="flex gap-1" role="tablist">
                {(['consignas', 'reglas', 'pizarra'] as Pestana[]).map((p) => (
                  <button key={p} role="tab" aria-selected={pestana === p} onClick={() => setPestana(p)}
                    className={'h-11 flex-1 rounded-lg border text-sm font-semibold capitalize ' + (pestana === p ? '' : boton)}
                    style={pestana === p ? { background: col, color: '#000', borderColor: col } : undefined}>{p}</button>
                ))}
              </div>
              {pestana === 'consignas' && (
                <div className="flex flex-col gap-3">
                  {e.consignas.frases.length > 0 && (
                    <ul className="flex flex-col gap-1.5">
                      {e.consignas.frases.map((f, i) => <li key={i} className="font-display text-2xl font-bold leading-tight sm:text-3xl">{f}</li>)}
                    </ul>
                  )}
                  {e.consignas.observar.length > 0 && (
                    <div><p className={'text-[12px] font-semibold uppercase tracking-wide ' + suave}>Qué observar</p>
                      <ul className="list-disc pl-5 text-base">{e.consignas.observar.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                  )}
                  {e.consignas.intervenir.length > 0 && (
                    <div><p className={'text-[12px] font-semibold uppercase tracking-wide ' + suave}>Cuándo intervenir</p>
                      <ul className="list-disc pl-5 text-base">{e.consignas.intervenir.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                  )}
                  {!e.consignas.frases.length && !e.consignas.observar.length && <p className={suave}>Este ejercicio no tiene consignas. Generalas en el editor (botón Generar ejercicio).</p>}
                </div>
              )}
              {pestana === 'reglas' && (
                e.reglas.length ? (
                  <ol className="flex list-decimal flex-col gap-2 pl-6 text-lg leading-snug">
                    {e.reglas.map((r) => <li key={r.id}>{r.texto}</li>)}
                  </ol>
                ) : <p className={suave}>Sin reglas cargadas.</p>
              )}
              {pestana === 'pizarra' && <MiniCancha c={e.config} pizarra={e.pizarra} detalle className="w-full" />}
            </>
          ) : (
            <div className="flex flex-1 flex-col justify-center gap-2 text-center">
              <p className={'text-[12px] font-semibold uppercase tracking-wide ' + suave}>{t.rol ? ROL_INFO[t.rol].label : 'Bloque'}</p>
              <p className="font-display text-3xl font-bold leading-tight">{t.titulo}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
