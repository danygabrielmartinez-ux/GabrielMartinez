import { useRef, useState, type PointerEvent as RPE } from 'react';
import type { ColorFigura, Ejercicio, Ficha, Figura, PizarraEjercicio, TipoFigura } from '../../lib/ejercicios/types';
import { COLOR_FIGURA, FIGURAS, cajaDesde, dentroDeFigura } from '../../lib/ejercicios/figuras';
import { FiguraSvg } from './FiguraSvg';
import type { Pt, Stroke, StrokeKind, ZoneColor } from '../../lib/types';
import { COLORS, STROKES, uid } from '../../lib/geometry';
import { m2PorJugador } from '../../lib/ejercicios/biblioteca';
import { colorFicha, pecheraEquipo, pizarraInicial, sincronizar, tamanosEquipos, zonaEn, zonasDeReglas, ARQUERO_COLOR } from '../../lib/ejercicios/pizarra';
import { COMODIN_COLOR } from '../../lib/ejercicios/catalogos';
import { Numero } from './FormularioConfig';
import { Icon } from '../Icon';

type Herramienta = 'mover' | 'pase' | 'conduccion' | 'desmarque' | 'cobertura' | 'zona' | 'figura' | 'borrar';

const HERRAMIENTAS: { id: Herramienta; label: string }[] = [
  { id: 'mover', label: 'Mover' },
  { id: 'pase', label: 'Pase' },
  { id: 'conduccion', label: 'Conducción' },
  { id: 'desmarque', label: 'Desmarque' },
  { id: 'cobertura', label: 'Cobertura' },
  { id: 'zona', label: 'Pintar Z1–Z16' },
  { id: 'figura', label: 'Figuras' },
  { id: 'borrar', label: 'Borrar' },
];
const CICLO_ZONA: (ZoneColor | undefined)[] = ['cyan', 'lime', 'magenta', undefined];

interface Props {
  ejercicio: Ejercicio;
  onChange: (e: Ejercicio) => void;
}

/**
 * Pizarra a medida del ejercicio. Dibuja en metros reales (largo × ancho) y guarda en
 * coordenadas normalizadas, así cambiar las medidas no desarma la ubicación.
 */
export function PizarraTarea({ ejercicio: e, onChange }: Props) {
  const c = e.config;
  const L = c.espacio.largo, W = c.espacio.ancho;
  const piz = sincronizar(e.pizarra, c);
  const [tool, setTool] = useState<Herramienta>('mover');
  const [verZonas, setVerZonas] = useState(true);
  const [historial, setHistorial] = useState<PizarraEjercicio[]>([]);
  const [confirmarAuto, setConfirmarAuto] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const [forma, setForma] = useState<TipoFigura>('zona');
  const [colorFig, setColorFig] = useState<ColorFigura>('cyan');
  const [relleno, setRelleno] = useState(false);
  const drag = useRef<{ tipo: 'ficha'; id: string; antes: PizarraEjercicio } | { tipo: 'flecha'; a: Pt } | { tipo: 'figura'; a: Pt } | null>(null);
  const [vivo, setVivo] = useState<{ fichas?: Ficha[]; flecha?: { a: Pt; b: Pt }; figura?: Figura } | null>(null);
  const figuras = piz.figuras ?? [];

  // escala visual (todo proporcional al tamaño del espacio)
  const M = Math.max(L, W);
  const pad = M * 0.07;
  const abajo = c.equipos > 2 ? W * 0.09 * (c.equipos - 2) + pad : pad;   // lugar para los equipos que esperan
  const R = Math.max(0.55, M * 0.021);
  const k = M / 105;

  const guardar = (p: PizarraEjercicio, registrar = true) => {
    if (registrar) setHistorial((h) => [...h.slice(-40), piz]);
    onChange({ ...e, pizarra: p });
  };
  const deshacer = () => {
    const prev = historial[historial.length - 1];
    if (!prev) return;
    setHistorial((h) => h.slice(0, -1));
    onChange({ ...e, pizarra: prev });
  };

  // ── coordenadas ─────────────────────────────────────────────────────────
  const aNorm = (ev: { clientX: number; clientY: number }): Pt => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const m = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: m.x / L, y: m.y / W };
  };
  const lim = (p: Pt): Pt => ({ x: Math.min(1.06, Math.max(-0.06, p.x)), y: Math.min(1 + abajo / W - 0.02, Math.max(-0.06, p.y)) });
  const r3 = (n: number) => Math.round(n * 1000) / 1000;

  const fichaEn = (p: Pt) => {
    let mejor: Ficha | null = null, md = R * 1.25;
    for (const f of piz.fichas) {
      const d = Math.hypot((f.x - p.x) * L, (f.y - p.y) * W);
      if (d < md) { md = d; mejor = f; }
    }
    return mejor;
  };

  const onDown = (ev: RPE<SVGSVGElement>) => {
    const p = aNorm(ev);
    if (tool === 'mover') {
      const f = fichaEn(p);
      if (!f) return;
      svgRef.current!.setPointerCapture(ev.pointerId);
      drag.current = { tipo: 'ficha', id: f.id, antes: piz };
    } else if (tool === 'zona') {
      if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return;
      const z = String(zonaEn(p.x, p.y));
      const actual = piz.zonas[z];
      const sig = CICLO_ZONA[(CICLO_ZONA.indexOf(actual) + 1) % CICLO_ZONA.length];
      const zonas = { ...piz.zonas };
      if (sig) zonas[z] = sig; else delete zonas[z];
      guardar({ ...piz, zonas });
    } else if (tool === 'figura') {
      const a = lim(p);
      svgRef.current!.setPointerCapture(ev.pointerId);
      drag.current = { tipo: 'figura', a };
      setVivo({ figura: { id: 'vivo', tipo: forma, x: a.x, y: a.y, w: 0, h: 0, color: colorFig, relleno } });
    } else if (tool === 'borrar') {
      // borra la flecha más cercana; si no hay, la figura más chica que contenga el punto
      let mejor: Stroke | null = null, md = M * 0.04;
      for (const s of piz.flechas) {
        const d = distSeg({ x: p.x * L, y: p.y * W }, { x: s.a.x * L, y: s.a.y * W }, { x: s.b.x * L, y: s.b.y * W });
        if (d < md) { md = d; mejor = s; }
      }
      if (mejor) guardar({ ...piz, flechas: piz.flechas.filter((s) => s !== mejor) });
      else {
        const fig = figuras.filter((f) => dentroDeFigura(f, p)).sort((x, y) => x.w * x.h - y.w * y.h)[0];
        if (fig) guardar({ ...piz, figuras: figuras.filter((f) => f !== fig) });
      }
    } else {
      const f = fichaEn(p);
      const a = f ? { x: f.x, y: f.y } : p;
      svgRef.current!.setPointerCapture(ev.pointerId);
      drag.current = { tipo: 'flecha', a };
      setVivo({ flecha: { a, b: a } });
    }
  };

  const onMove = (ev: RPE<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = lim(aNorm(ev));
    if (d.tipo === 'figura') { const { metros: _m, ...caja } = cajaDesde(forma, d.a, p, L, W); void _m; setVivo({ figura: { id: 'vivo', tipo: forma, ...caja, color: colorFig, relleno } }); return; }
    if (d.tipo === 'ficha') setVivo({ fichas: (vivo?.fichas ?? piz.fichas).map((f) => (f.id === d.id ? { ...f, x: r3(p.x), y: r3(p.y) } : f)) });
    else setVivo({ flecha: { a: d.a, b: p } });
  };

  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.tipo === 'ficha' && vivo?.fichas) {
      setHistorial((h) => [...h.slice(-40), d.antes]);
      guardar({ ...piz, fichas: vivo.fichas }, false);
    } else if (d?.tipo === 'figura' && vivo?.figura) {
      const f = vivo.figura;
      if (Math.max(f.w * L, f.h * W) > Math.max(1, M * 0.02)) guardar({ ...piz, figuras: [...figuras, { ...f, id: 'g_' + uid() }] });
    } else if (d?.tipo === 'flecha' && vivo?.flecha) {
      const { a, b } = vivo.flecha;
      if (Math.hypot((b.x - a.x) * L, (b.y - a.y) * W) > R * 1.5) {
        // si termina sobre una ficha, se engancha a ella
        const f = fichaEn(b);
        const fin = f && (f.x !== a.x || f.y !== a.y) ? { x: f.x, y: f.y } : { x: r3(b.x), y: r3(b.y) };
        guardar({ ...piz, flechas: [...piz.flechas, { id: 's_' + uid(), kind: tool as StrokeKind, a, b: fin }] });
      }
    }
    setVivo(null);
  };

  const fichas = vivo?.fichas ?? piz.fichas;
  const zonasReglas = zonasDeReglas(e.reglas);
  const tam = tamanosEquipos(c);
  const m2 = m2PorJugador(c);

  // ── dibujo ──────────────────────────────────────────────────────────────
  const arcoAncho = (grande: boolean) => Math.min(grande ? 7.32 : 3, W * (grande ? 0.4 : 0.2));
  const fondo = Math.max(0.6, M * 0.015);
  const mini = c.material.arcos.mini;
  const posMini: [number, number][] = mini >= 4 ? [[0, 0.25], [0, 0.75], [1, 0.25], [1, 0.75], [0, 0.5], [1, 0.5]] : [[0, 0.5], [1, 0.5], [0, 0.25], [1, 0.75]];

  const flecha = (s: { kind: StrokeKind; a: Pt; b: Pt }, key: string, fantasma = false) => {
    const st = STROKES[s.kind];
    let a = { x: s.a.x * L, y: s.a.y * W }, b = { x: s.b.x * L, y: s.b.y * W };
    // recorta para que la flecha nazca y muera en el borde de la ficha
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > R * 2.4) {
      const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
      a = { x: a.x + ux * R, y: a.y + uy * R };
      b = { x: b.x - ux * R * 1.05, y: b.y - uy * R * 1.05 };
    }
    const w = Math.max(0.12, st.width * k * 1.6);
    const dash = st.dash ? st.dash.split(' ').map((n) => Number(n) * k * 1.6).join(' ') : undefined;
    return (
      <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={st.color} strokeWidth={w} strokeDasharray={dash}
        strokeLinecap="round" markerEnd={st.arrow ? `url(#pz-punta-${s.kind})` : undefined} opacity={fantasma ? 0.7 : 1} />
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {/* barra: medidas + densidad */}
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex w-36 flex-col gap-1 text-[12px] text-zinc-400">Largo
          <Numero id="pz-largo" value={L} min={5} max={120} sufijo="m" onChange={(v) => onChange({ ...e, config: { ...c, espacio: { ...c.espacio, preset: 'personalizado', largo: v } } })} />
        </label>
        <span className="pb-2.5 text-zinc-500">×</span>
        <label className="flex w-36 flex-col gap-1 text-[12px] text-zinc-400">Ancho
          <Numero id="pz-ancho" value={W} min={5} max={90} sufijo="m" onChange={(v) => onChange({ ...e, config: { ...c, espacio: { ...c.espacio, preset: 'personalizado', ancho: v } } })} />
        </label>
        <p className="ml-auto pb-1 text-right">
          <span className="block font-mono text-xl font-semibold text-cyan-neon" aria-live="polite" id="pz-m2">{m2 ? Math.round(m2) : '—'} m²/jugador</span>
          <span className="text-[12px] text-zinc-400">{Math.round(L * W)} m² · {c.jugadores.campo} de campo</span>
        </p>
      </div>

      {/* herramientas */}
      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Herramientas de la pizarra">
        {HERRAMIENTAS.map((h) => {
          const on = tool === h.id;
          const col = h.id in STROKES ? STROKES[h.id as StrokeKind].color : h.id === 'borrar' ? '#FF2A85' : h.id === 'figura' ? COLOR_FIGURA[colorFig].pantalla : '#FAFAFA';
          return (
            <button key={h.id} onClick={() => setTool(h.id)} aria-pressed={on}
              className={'flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition ' + (on ? 'bg-white/[.06] font-semibold text-snow' : 'border-steel text-zinc-400 hover:text-snow')}
              style={on ? { borderColor: col } : undefined}>
              {h.id in STROKES && (
                <svg viewBox="0 0 24 8" className="h-2 w-5" aria-hidden>
                  <line x1="1" y1="4" x2="19" y2="4" stroke={col} strokeWidth="2" strokeDasharray={h.id === 'conduccion' ? '1 3' : h.id === 'cobertura' ? '4 3' : undefined} strokeLinecap="round" />
                  {STROKES[h.id as StrokeKind].arrow && <path d="M17 0.5 L23 4 L17 7.5z" fill={col} />}
                </svg>
              )}
              {h.label}
            </button>
          );
        })}
        <span className="mx-1 h-6 w-px bg-steel" />
        <button onClick={deshacer} disabled={!historial.length} className="flex h-9 items-center gap-1 rounded-lg border border-steel px-2.5 text-[13px] text-zinc-300 hover:text-snow disabled:opacity-30">
          <Icon name="undo" className="h-4 w-4" />Deshacer
        </button>
        <button onClick={() => setVerZonas(!verZonas)} aria-pressed={verZonas}
          className={'h-9 rounded-lg border px-2.5 text-[13px] ' + (verZonas ? 'border-lime-neon/60 text-lime-neon' : 'border-steel text-zinc-400 hover:text-snow')}>
          Zonas Z1–Z16
        </button>
        {confirmarAuto ? (
          <span className="flex items-center gap-1 text-[13px] text-[#FFB020]">
            ¿Reubicar todas las fichas?
            <button onClick={() => { guardar({ ...pizarraInicial(c), flechas: piz.flechas, zonas: piz.zonas }); setConfirmarAuto(false); }} className="rounded px-2 py-1 font-semibold hover:bg-[#FFB020]/10">Sí</button>
            <button onClick={() => setConfirmarAuto(false)} className="rounded px-2 py-1 text-zinc-400 hover:text-snow">No</button>
          </span>
        ) : (
          <button onClick={() => setConfirmarAuto(true)} className="flex h-9 items-center gap-1 rounded-lg border border-steel px-2.5 text-[13px] text-zinc-300 hover:text-snow">
            <Icon name="reset" className="h-4 w-4" />Ubicar automático
          </button>
        )}
        {figuras.length > 0 && (
          <button onClick={() => guardar({ ...piz, figuras: [] })} className="flex h-9 items-center gap-1 rounded-lg border border-steel px-2.5 text-[13px] text-zinc-300 hover:text-magenta-neon">
            <Icon name="trash" className="h-4 w-4" />Quitar figuras
          </button>
        )}
        {piz.flechas.length > 0 && (
          <button onClick={() => guardar({ ...piz, flechas: [] })} className="flex h-9 items-center gap-1 rounded-lg border border-steel px-2.5 text-[13px] text-zinc-300 hover:text-magenta-neon">
            <Icon name="trash" className="h-4 w-4" />Quitar flechas
          </button>
        )}
      </div>

      {/* opciones de figuras */}
      {tool === 'figura' && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-steel bg-white/[.02] p-2" role="group" aria-label="Opciones de figura">
          {FIGURAS.map((f) => (
            <button key={f.tipo} onClick={() => setForma(f.tipo)} aria-pressed={forma === f.tipo} title={f.label}
              className={'flex h-9 items-center gap-1.5 rounded-lg border px-2 text-[13px] ' + (forma === f.tipo ? 'border-cyan-neon/70 bg-white/[.06] font-semibold text-snow' : 'border-steel text-zinc-400 hover:text-snow')}>
              <svg viewBox="-1 -1 22 22" className="h-4 w-4" aria-hidden>
                <FiguraSvg f={{ id: 'i', tipo: f.tipo, x: f.tipo === 'rectangulo' || f.tipo === 'zona' ? 0 : 0.1, y: f.tipo === 'rectangulo' || f.tipo === 'zona' ? 0.2 : 0.05, w: f.tipo === 'rectangulo' || f.tipo === 'zona' ? 1 : 0.8, h: f.tipo === 'rectangulo' || f.tipo === 'zona' ? 0.6 : 0.9, color: colorFig, relleno: false }} L={20} W={20} grosor={1.6} />
              </svg>
              {f.label}
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-steel" />
          {(Object.keys(COLOR_FIGURA) as ColorFigura[]).map((k) => (
            <button key={k} onClick={() => setColorFig(k)} aria-pressed={colorFig === k} aria-label={'Color ' + COLOR_FIGURA[k].label} title={COLOR_FIGURA[k].label}
              className={'h-7 w-7 rounded-full border-2 ' + (colorFig === k ? 'border-snow' : 'border-transparent opacity-70 hover:opacity-100')}
              style={{ background: COLOR_FIGURA[k].pantalla }} />
          ))}
          {forma !== 'zona' && (
            <label className="ml-1 flex items-center gap-1.5 text-[13px] text-zinc-300">
              <input type="checkbox" checked={relleno} onChange={(ev) => setRelleno(ev.target.checked)} className="h-4 w-4 accent-cyan-400" />Con relleno
            </label>
          )}
        </div>
      )}

      {/* cancha */}
      <svg ref={svgRef} viewBox={`${-pad} ${-pad} ${L + pad * 2} ${W + pad + abajo}`}
        className={'block w-full touch-none select-none rounded-xl bg-[#0B0B0E] ' + (tool === 'mover' ? 'cursor-grab' : 'cursor-crosshair')}
        style={{ maxHeight: '72vh' }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        role="img" aria-label={`Pizarra del ejercicio, ${L} por ${W} metros`}>
        <defs>
          {(Object.keys(STROKES) as StrokeKind[]).map((kd) => (
            <marker key={kd} id={`pz-punta-${kd}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill={STROKES[kd].color} />
            </marker>
          ))}
        </defs>

        {/* césped y zonas */}
        <rect x={0} y={0} width={L} height={W} fill="#101318" />
        {Array.from({ length: 16 }, (_, i) => {
          const col = Math.floor(i / 4), fila = i % 4, n = i + 1;
          const pintada = piz.zonas[String(n)];
          const deRegla = verZonas && zonasReglas.has(n);
          return (
            <g key={n}>
              {(pintada || deRegla) && (
                <rect x={(col * L) / 4} y={(fila * W) / 4} width={L / 4} height={W / 4}
                  fill={pintada ? COLORS[pintada] : COLORS.lime} opacity={pintada ? 0.16 : 0.07} />
              )}
              {verZonas && (
                <text x={(col * L) / 4 + M * 0.012} y={(fila * W) / 4 + M * 0.03} fontSize={M * 0.022}
                  fill={deRegla ? COLORS.lime : 'rgba(250,250,250,.3)'} fontFamily="JetBrains Mono, monospace" style={{ pointerEvents: 'none' }}>Z{n}</text>
              )}
            </g>
          );
        })}
        {verZonas && [1, 2, 3].map((i) => (
          <g key={i} stroke="rgba(250,250,250,.12)" strokeWidth={M * 0.0025} strokeDasharray={`${M * 0.01} ${M * 0.01}`}>
            <line x1={(i * L) / 4} y1={0} x2={(i * L) / 4} y2={W} />
            <line x1={0} y1={(i * W) / 4} x2={L} y2={(i * W) / 4} />
          </g>
        ))}
        <rect x={0} y={0} width={L} height={W} fill="none" stroke="rgba(250,250,250,.7)" strokeWidth={M * 0.004} />
        <line x1={L / 2} y1={0} x2={L / 2} y2={W} stroke="rgba(250,250,250,.35)" strokeWidth={M * 0.003} />

        {/* arcos */}
        {c.material.arcos.grandes > 0 && (
          <g fill="none" stroke="#FAFAFA" strokeWidth={M * 0.005}>
            <rect x={-fondo} y={W / 2 - arcoAncho(true) / 2} width={fondo} height={arcoAncho(true)} />
            {c.material.arcos.grandes > 1 && <rect x={L} y={W / 2 - arcoAncho(true) / 2} width={fondo} height={arcoAncho(true)} />}
          </g>
        )}
        {mini > 0 && posMini.slice(0, Math.min(mini, posMini.length)).map(([lado, y], i) => (
          <rect key={i} x={lado ? L : -fondo * 0.7} y={y * W - arcoAncho(false) / 2} width={fondo * 0.7} height={arcoAncho(false)}
            fill="none" stroke="#FAFAFA" strokeWidth={M * 0.004} opacity={0.85} />
        ))}

        {/* zona de espera */}
        {c.equipos > 2 && (
          <text x={0} y={W + pad * 0.75} fontSize={M * 0.02} fill="rgba(250,250,250,.4)">Esperan afuera</text>
        )}

        {/* figuras */}
        {figuras.map((f) => <FiguraSvg key={f.id} f={f} L={L} W={W} grosor={Math.max(0.12, M * 0.005)} />)}
        {vivo?.figura && <FiguraSvg f={vivo.figura} L={L} W={W} grosor={Math.max(0.12, M * 0.005)} fantasma />}

        {/* flechas */}
        {piz.flechas.map((s) => flecha(s, s.id))}
        {vivo?.flecha && flecha({ kind: tool as StrokeKind, ...vivo.flecha }, 'vivo', true)}

        {/* fichas */}
        {fichas.map((f) => {
          const col = colorFicha(c, f);
          const claro = f.grupo === 'equipo' && ['amarillo', 'blanco', 'verde'].includes(pecheraEquipo(c, f.equipo));
          const txt = f.grupo === 'arquero' ? 'A' : f.grupo === 'comodin' ? 'C' : String(f.num);
          return (
            <g key={f.id} transform={`translate(${f.x * L} ${f.y * W})`} className={tool === 'mover' ? 'cursor-grab' : undefined}
              data-ficha={f.id}>
              <circle r={R} fill={f.grupo === 'arquero' ? '#15151A' : col} stroke={f.grupo === 'comodin' ? '#FAFAFA' : f.grupo === 'arquero' ? col : 'rgba(0,0,0,.55)'} strokeWidth={R * (f.grupo === 'arquero' ? 0.22 : 0.12)}
                strokeDasharray={f.grupo === 'comodin' ? `${R * 0.35} ${R * 0.2}` : undefined} />
              <text textAnchor="middle" dominantBaseline="central" fontSize={R * 1.05} fontWeight={700}
                fill={f.grupo === 'arquero' ? col : claro || f.grupo === 'comodin' ? '#0A0A0A' : '#FAFAFA'} fontFamily="JetBrains Mono, monospace" style={{ pointerEvents: 'none' }}>{txt}</text>
              {f.rol && <title>{f.rol}</title>}
            </g>
          );
        })}
      </svg>

      {/* leyenda */}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-300" aria-label="Leyenda">
        {tam.map((n, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: colorFicha(c, { grupo: 'equipo', equipo: i }) }} />
            <span className="capitalize">{pecheraEquipo(c, i)}</span> ({n}){i === 0 ? ' · ataca →' : ''}
          </li>
        ))}
        {c.comodines > 0 && <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border border-dashed border-white" style={{ background: COMODIN_COLOR }} />Comodines ({c.comodines})</li>}
        {c.jugadores.arqueros > 0 && <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 bg-[#15151A]" style={{ borderColor: ARQUERO_COLOR }} />Arqueros ({c.jugadores.arqueros})</li>}
        {zonasReglas.size > 0 && verZonas && <li className="flex items-center gap-1.5 text-lime-neon"><span className="h-3 w-3 rounded-sm bg-lime-neon/30" />Zonas de las reglas</li>}
      </ul>
      <p className="text-[12px] text-zinc-500">
        Mover: arrastrá las fichas. Flechas: arrastrá desde una ficha hasta otra o hasta un espacio. Pintar Z1–Z16: tocá una zona para pintarla (celeste → verde → rosa → nada). Figuras: elegí la forma y el color y arrastrá sobre la cancha. Borrar: tocá una flecha o una figura.
        Las fichas se ajustan solas si cambiás jugadores, equipos o comodines.
      </p>
    </div>
  );
}

function distSeg(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
