import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Ejercicio, Sesion } from '../../lib/ejercicios/types';
import { FASE_INFO } from '../../lib/ejercicios/catalogos';
import { m2PorJugador, reparto, tituloDe } from '../../lib/ejercicios/biblioteca';
import { colorFicha, pecheraEquipo, tamanosEquipos } from '../../lib/ejercicios/pizarra';
import { ROL_INFO, fmtFecha, ordenados, rpeBloque, tituloSesion, totales } from '../../lib/ejercicios/sesiones';
import { resumenEvaluaciones } from '../../lib/ejercicios/evaluacion';
import { copiar, nivelTexto, textoEstructura, textoMaterial, whatsappEjercicio, whatsappSesion } from '../../lib/ejercicios/exportar';
import { MiniCancha } from './MiniCancha';
import { Icon } from '../Icon';

type Props =
  | { tipo: 'ejercicio'; ejercicio: Ejercicio; onCerrar: () => void }
  | { tipo: 'sesion'; sesion: Sesion; ejercicios: Ejercicio[]; onCerrar: () => void };

const TIPO_REGLA: Record<string, string> = { numerica: 'Numérica', espacial: 'Espacial', temporal: 'Temporal', toques: 'Toques' };

/**
 * Ventana para compartir: vista previa de la ficha A4 (en claro, lista para imprimir o
 * guardar como PDF) y resumen para WhatsApp.
 */
export function Compartir(props: Props) {
  const [pestana, setPestana] = useState<'a4' | 'whatsapp'>('a4');
  const [incluirFichas, setIncluirFichas] = useState(true);
  const [copiado, setCopiado] = useState<'' | 'ok' | 'error'>('');

  const texto = props.tipo === 'ejercicio' ? whatsappEjercicio(props.ejercicio) : whatsappSesion(props.sesion, props.ejercicios);
  const nombre = props.tipo === 'ejercicio' ? tituloDe(props.ejercicio) : tituloSesion(props.sesion);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const titulo = document.title;
    // el nombre del PDF sale del título de la página
    document.title = `${nombre} - Staff Room`;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onCerrar(); };
    addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.title = titulo; removeEventListener('keydown', onKey); };
  }, [nombre]); // eslint-disable-line react-hooks/exhaustive-deps

  const hojas = props.tipo === 'ejercicio'
    ? <FichaEjercicio e={props.ejercicio} />
    : (
      <>
        <HojaSesion s={props.sesion} ejercicios={props.ejercicios} />
        {incluirFichas && ejerciciosDeSesion(props.sesion, props.ejercicios).map((e) => <FichaEjercicio key={e.id} e={e} />)}
      </>
    );

  return createPortal(
    <div className="impresion-raiz fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm" role="dialog" aria-modal aria-label="Compartir">
      {/* barra (no se imprime) */}
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-steel bg-void px-3 py-2">
        <div className="inline-flex rounded-xl border border-steel bg-graphite/70 p-1" role="tablist">
          {([['a4', 'Ficha A4 / PDF'], ['whatsapp', 'WhatsApp']] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={pestana === k} onClick={() => setPestana(k)}
              className={'h-9 rounded-lg px-3 text-sm font-medium ' + (pestana === k ? 'bg-cyan-neon/10 text-cyan-neon' : 'text-zinc-400 hover:text-snow')}>{l}</button>
          ))}
        </div>
        {pestana === 'a4' && (
          <>
            <button onClick={() => window.print()} className="btn-primary" id="cp-imprimir"><Icon name="download" />Imprimir / Guardar PDF</button>
            {props.tipo === 'sesion' && (
              <label className="flex items-center gap-2 text-[13px] text-zinc-300">
                <input type="checkbox" checked={incluirFichas} onChange={(e) => setIncluirFichas(e.target.checked)} className="h-4 w-4 accent-[#00F0FF]" />
                Incluir la ficha de cada ejercicio
              </label>
            )}
          </>
        )}
        <button onClick={props.onCerrar} className="ml-auto grid h-10 w-10 place-items-center rounded-lg border border-steel text-snow" aria-label="Cerrar"><Icon name="close" /></button>
      </div>

      {pestana === 'a4' ? (
        <div className="impresion-scroll flex-1 overflow-auto p-3 sm:p-6">
          <p className="no-print mx-auto mb-3 max-w-[210mm] text-center text-[13px] text-zinc-400">
            Vista previa en hoja A4. En la ventana de impresión elegí «Guardar como PDF» para obtener el archivo.
          </p>
          <div className="impresion-hojas mx-auto flex w-full max-w-[210mm] flex-col gap-6">{hojas}</div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center overflow-auto p-3 sm:p-6">
          <div className="flex w-full max-w-lg flex-col gap-3">
            <div className="whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-[#005C4B] p-3 text-[15px] leading-snug text-[#E9EDEF] shadow-lg" id="cp-texto">
              {formatoWhatsapp(texto)}
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={async () => setCopiado((await copiar(texto)) ? 'ok' : 'error')} className="btn-primary" id="cp-copiar">
                <Icon name="copy" />{copiado === 'ok' ? '¡Copiado!' : 'Copiar texto'}
              </button>
              <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer"
                className="btn-ghost !border-[#25D366]/70 !text-[#25D366]">Abrir WhatsApp</a>
            </div>
            {copiado === 'error' && <p className="text-[13px] text-[#FFB020]">No se pudo copiar automáticamente: mantené apretado el texto y copialo a mano.</p>}
            <p className="text-[12px] text-zinc-500">Pegalo en el grupo del cuerpo técnico o de los jugadores. Las *palabras entre asteriscos* salen en negrita en WhatsApp.</p>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

const ejerciciosDeSesion = (s: Sesion, ejercicios: Ejercicio[]) =>
  ordenados(s)
    .map((b) => (b.ejercicioId ? ejercicios.find((x) => x.id === b.ejercicioId) : undefined))
    .filter((e, i, arr): e is Ejercicio => !!e && arr.indexOf(e) === i);

/** Muestra *negrita* y _cursiva_ como las ve WhatsApp. */
function formatoWhatsapp(t: string): ReactNode[] {
  return t.split(/(\*[^*\n]+\*|_[^_\n]+_)/g).map((p, i) =>
    p.startsWith('*') && p.endsWith('*') && p.length > 2 ? <b key={i}>{p.slice(1, -1)}</b>
      : p.startsWith('_') && p.endsWith('_') && p.length > 2 ? <i key={i}>{p.slice(1, -1)}</i> : p);
}

// ── hojas A4 (siempre en claro) ───────────────────────────────────────────

function Hoja({ children }: { children: ReactNode }) {
  return (
    <article className="hoja-a4 flex flex-col gap-2 bg-white p-[10mm] text-[11pt] leading-snug text-zinc-900 shadow-2xl"
      style={{ fontFamily: 'Inter, system-ui, sans-serif', minHeight: '297mm' }}>
      {children}
    </article>
  );
}

function Encabezado({ titulo, sub, derecha }: { titulo: string; sub: string; derecha?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 border-b-2 border-zinc-900 pb-2">
      <div className="min-w-0">
        <p className="text-[8.5pt] font-semibold uppercase tracking-widest text-zinc-500">Staff Room · CT Gabriel Martínez</p>
        <h1 className="text-[18pt] font-bold leading-tight">{titulo}</h1>
        <p className="text-[10pt] text-zinc-600">{sub}</p>
      </div>
      {derecha}
    </header>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded border-2 border-zinc-900 px-2 py-0.5 font-mono text-[12pt] font-bold">{children}</span>;
}

function FichaEjercicio({ e }: { e: Ejercicio }) {
  const c = e.config;
  const ev = resumenEvaluaciones(e);
  const mat = textoMaterial(c);
  const tam = tamanosEquipos(c);
  return (
    <Hoja>
      <Encabezado titulo={tituloDe(e)} sub={`${FASE_INFO[c.fase]} · ${nivelTexto(c)} · Sistema ${c.sistema}`}
        derecha={<div className="flex flex-col items-end gap-1"><Chip>{c.md}</Chip><span className="text-[8.5pt] text-zinc-500">{fmtFecha(hoy())}</span></div>} />

      {e.objetivo && <p className="text-[11pt]"><b>Objetivo:</b> {e.objetivo}</p>}

      <div className="grid grid-cols-4 gap-2 text-[9.5pt]">
        <Caja t="Jugadores">{reparto(c).texto}</Caja>
        <Caja t="Espacio">{c.espacio.largo} × {c.espacio.ancho} m · <b>{Math.round(m2PorJugador(c))} m²/j</b></Caja>
        <Caja t="Estructura">{textoEstructura(e)}</Caja>
        <Caja t="Carga">RPE {c.rpeObjetivo} · {c.rpeObjetivo * c.volumenMin} UA</Caja>
      </div>

      <figure className="flex flex-col gap-1">
        <MiniCancha c={c} pizarra={e.pizarra} detalle claro className="max-h-[82mm] w-full border border-zinc-300" />
        <figcaption className="flex flex-wrap gap-x-3 text-[8.5pt] text-zinc-600">
          {tam.map((n, i) => (
            <span key={i} className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-full border border-zinc-700" style={{ background: colorFicha(c, { grupo: 'equipo', equipo: i }) }} /><span className="capitalize">{pecheraEquipo(c, i)}</span> ({n})</span>
          ))}
          {c.comodines > 0 && <span>C = comodín ({c.comodines})</span>}
          {c.jugadores.arqueros > 0 && <span>A = arquero ({c.jugadores.arqueros})</span>}
          <span>Atacan → los {pecheraEquipo(c, 0)}</span>
          {mat.length > 0 && <span className="ml-auto">Material: {mat.join(', ')}</span>}
        </figcaption>
      </figure>

      {e.reglas.length > 0 && (
        <section>
          <h2 className="mb-1 border-b border-zinc-300 text-[11pt] font-bold uppercase tracking-wide">Reglas</h2>
          <ol className="list-decimal pl-5 text-[10pt]">
            {e.reglas.map((r) => <li key={r.id}><span className="text-[8.5pt] font-semibold uppercase text-zinc-500">{TIPO_REGLA[r.tipo]} · </span>{r.texto}</li>)}
          </ol>
        </section>
      )}

      {(e.consignas.observar.length + e.consignas.intervenir.length + e.consignas.frases.length > 0) && (
        <section className="grid grid-cols-3 gap-3 text-[9.5pt]">
          <Lista t="Qué observar" items={e.consignas.observar} />
          <Lista t="Cuándo intervenir" items={e.consignas.intervenir} />
          <Lista t="Frases para el campo" items={e.consignas.frases} fuerte />
        </section>
      )}

      {e.estructura?.rotacion && <p className="text-[9.5pt]"><b>Rotación:</b> {e.estructura.rotacion}</p>}
      {ev.cantidad > 0 && (
        <p className="text-[9pt] text-zinc-600">
          Evaluado {ev.cantidad} {ev.cantidad > 1 ? 'veces' : 'vez'}{ev.estrellas !== null ? ` · ★ ${ev.estrellas.toFixed(1)}` : ''}
          {ev.ultima && [...ev.ultima.ajustes, ev.ultima.ajuste].filter(Boolean).length > 0 ? ` · Último ajuste: ${[...ev.ultima.ajustes, ev.ultima.ajuste].filter(Boolean).join(', ')}` : ''}
        </p>
      )}

      <section className="mt-auto">
        <h2 className="text-[9pt] font-bold uppercase tracking-wide text-zinc-500">Observaciones</h2>
        {[0, 1].map((i) => <div key={i} className="h-[7mm] border-b border-zinc-300" />)}
      </section>
    </Hoja>
  );
}

function HojaSesion({ s, ejercicios }: { s: Sesion; ejercicios: Ejercicio[] }) {
  const t = totales(s, ejercicios);
  return (
    <Hoja>
      <Encabezado titulo={tituloSesion(s)} sub={`${fmtFecha(s.fecha)} · Sesión de entrenamiento`} derecha={<Chip>{s.md}</Chip>} />
      <div className="grid grid-cols-3 gap-2 text-[10pt]">
        <Caja t="Tiempo total"><b className="text-[13pt]">{t.minutos} min</b></Caja>
        <Caja t="Carga"><b className="text-[13pt]">{Math.round(t.ua)} UA</b></Caja>
        <Caja t="RPE medio"><b className="text-[13pt]">{t.rpeMedio.toFixed(1)}</b></Caja>
      </div>
      <table className="w-full border-collapse text-[10pt]">
        <thead>
          <tr className="border-b-2 border-zinc-900 text-left text-[8.5pt] uppercase tracking-wide text-zinc-600">
            <th className="py-1 pr-2">Bloque</th><th className="py-1 pr-2">Contenido</th><th className="py-1 pr-2 text-right">Min</th><th className="py-1 pr-2 text-right">RPE</th><th className="py-1 text-right">UA</th>
          </tr>
        </thead>
        <tbody>
          {ordenados(s).map((b) => {
            const e = b.ejercicioId ? ejercicios.find((x) => x.id === b.ejercicioId) : null;
            const rpe = rpeBloque(b, ejercicios);
            return (
              <tr key={b.id} className="border-b border-zinc-300 align-top">
                <td className="py-1.5 pr-2 font-semibold">{ROL_INFO[b.rol].label}</td>
                <td className="py-1.5 pr-2">
                  {e ? <><b>{tituloDe(e)}</b><br /><span className="text-[9pt] text-zinc-600">{reparto(e.config).texto} · {e.config.espacio.largo}×{e.config.espacio.ancho} m · {textoEstructura(e)}</span></> : b.texto || '—'}
                </td>
                <td className="py-1.5 pr-2 text-right font-mono">{b.minutos}</td>
                <td className="py-1.5 pr-2 text-right font-mono">{rpe}</td>
                <td className="py-1.5 text-right font-mono">{b.minutos * rpe}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {s.notas?.trim() && <p className="text-[10pt]"><b>Notas:</b> {s.notas}</p>}
      <section className="mt-auto">
        <h2 className="mb-1 text-[9pt] font-bold uppercase tracking-wide text-zinc-500">Observaciones</h2>
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[8mm] border-b border-zinc-300" />)}
      </section>
    </Hoja>
  );
}

function Caja({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div className="rounded border border-zinc-300 px-2 py-1">
      <p className="text-[7.5pt] font-semibold uppercase tracking-wide text-zinc-500">{t}</p>
      <p>{children}</p>
    </div>
  );
}

function Lista({ t, items, fuerte }: { t: string; items: string[]; fuerte?: boolean }) {
  return (
    <div>
      <h3 className="mb-0.5 border-b border-zinc-300 text-[8.5pt] font-bold uppercase tracking-wide">{t}</h3>
      <ul className={'list-disc pl-4 ' + (fuerte ? 'font-semibold' : '')}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
