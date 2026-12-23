import { useState } from 'react';
import type { BibliotecaEjercicios, Ejercicio, Sesion } from '../../lib/ejercicios/types';
import { duplicar, nuevoEjercicio } from '../../lib/ejercicios/biblioteca';
import { nuevaSesion, tituloSesion } from '../../lib/ejercicios/sesiones';
import { uid } from '../../lib/geometry';
import { Biblioteca } from './Biblioteca';
import { EditorEjercicio } from './EditorEjercicio';
import { ListaSesiones } from './ListaSesiones';
import { EditorSesion } from './EditorSesion';

interface Props {
  biblioteca: BibliotecaEjercicios;
  onChange: (fn: (b: BibliotecaEjercicios) => BibliotecaEjercicios) => void;
  sistemaActual: string;                  // sistema propio abierto: valor inicial del sistema de referencia
}

type Pantalla =
  | { tipo: 'biblioteca' }
  | { tipo: 'editor'; borrador: Ejercicio; guardado: boolean; tocado: boolean; volverASesion?: string }
  | { tipo: 'sesiones' }
  | { tipo: 'sesion'; id: string };

const SECCION_KEY = 'modelo-de-juego:ejercicios:seccion';

/** Pestaña "Ejercicios": biblioteca de ejercicios y sesiones, con sus editores. */
export function Ejercicios({ biblioteca, onChange, sistemaActual }: Props) {
  const [pantalla, setPantallaRaw] = useState<Pantalla>(() => {
    try { return localStorage.getItem(SECCION_KEY) === 'sesiones' ? { tipo: 'sesiones' } : { tipo: 'biblioteca' }; } catch { return { tipo: 'biblioteca' }; }
  });
  const setPantalla = (p: Pantalla) => {
    setPantallaRaw(p);
    if (p.tipo === 'biblioteca' || p.tipo === 'sesiones') try { localStorage.setItem(SECCION_KEY, p.tipo); } catch { /* sin almacenamiento */ }
  };
  const lista = biblioteca.ejercicios;

  // ── ejercicios ──────────────────────────────────────────────────────────
  const upsert = (e: Ejercicio) =>
    onChange((b) => {
      const i = b.ejercicios.findIndex((x) => x.id === e.id);
      const ejercicios = i >= 0 ? b.ejercicios.map((x) => (x.id === e.id ? e : x)) : [e, ...b.ejercicios];
      return { ...b, ejercicios };
    });

  const eliminar = (id: string) => onChange((b) => ({ ...b, ejercicios: b.ejercicios.filter((x) => x.id !== id) }));

  const abrir = (id: string, volverASesion?: string) => {
    const e = lista.find((x) => x.id === id);
    if (e) { setPantalla({ tipo: 'editor', borrador: e, guardado: true, tocado: false, volverASesion }); scrollTo({ top: 0 }); }
  };

  const duplicarYAbrir = (id: string) => {
    const e = lista.find((x) => x.id === id);
    if (!e) return;
    const copia = duplicar(e);
    upsert(copia);
    setPantalla({ tipo: 'editor', borrador: copia, guardado: true, tocado: false });
    scrollTo({ top: 0 });
  };

  // ── sesiones ────────────────────────────────────────────────────────────
  const upsertSesion = (s: Sesion) =>
    onChange((b) => {
      const i = b.sesiones.findIndex((x) => x.id === s.id);
      return { ...b, sesiones: i >= 0 ? b.sesiones.map((x) => (x.id === s.id ? s : x)) : [s, ...b.sesiones] };
    });
  const eliminarSesion = (id: string) => onChange((b) => ({ ...b, sesiones: b.sesiones.filter((x) => x.id !== id) }));

  // ── navegación entre secciones ──────────────────────────────────────────
  const enSesiones = pantalla.tipo === 'sesiones' || pantalla.tipo === 'sesion';
  const selector = (pantalla.tipo === 'biblioteca' || pantalla.tipo === 'sesiones') && (
    <div className="mb-4 inline-flex rounded-xl border border-steel bg-graphite/70 p-1" role="tablist" aria-label="Sección">
      {([['biblioteca', `Ejercicios (${lista.length})`], ['sesiones', `Sesiones (${biblioteca.sesiones.length})`]] as const).map(([t, label]) => {
        const on = t === 'sesiones' ? enSesiones : !enSesiones;
        return (
          <button key={t} role="tab" aria-selected={on} onClick={() => setPantalla({ tipo: t })}
            className={'h-9 rounded-lg px-4 text-sm font-medium transition ' + (on ? 'bg-lime-neon/10 text-lime-neon' : 'text-zinc-400 hover:text-snow')}>
            {label}
          </button>
        );
      })}
    </div>
  );

  if (pantalla.tipo === 'editor') {
    const { borrador, guardado, volverASesion } = pantalla;
    const volver = () => (volverASesion && biblioteca.sesiones.some((s) => s.id === volverASesion)
      ? setPantalla({ tipo: 'sesion', id: volverASesion }) : setPantalla({ tipo: 'biblioteca' }));
    return (
      <EditorEjercicio
        key={borrador.id}
        ejercicio={borrador}
        guardado={guardado}
        cambiosSinGuardar={pantalla.tocado}
        volverTexto={volverASesion ? 'Volver a la sesión' : 'Biblioteca'}
        onChange={(next) => {
          const e = { ...next, actualizadoEl: new Date().toISOString() };
          setPantalla({ ...pantalla, borrador: e, tocado: true });
          if (guardado) upsert(e);                      // los ya guardados se graban solos
        }}
        onGuardar={() => { upsert(borrador); setPantalla({ ...pantalla, guardado: true }); }}
        onVolver={volver}
        onDuplicar={() => duplicarYAbrir(borrador.id)}
        onEliminar={() => { eliminar(borrador.id); setPantalla({ tipo: 'biblioteca' }); }}
        onCrearCopia={(variante) => {
          const copia = { ...duplicar(variante), titulo: (borrador.titulo || 'Ejercicio') + ' (variante)', basadoEn: borrador.id };
          upsert(copia);
          setPantalla({ tipo: 'editor', borrador: copia, guardado: true, tocado: false });
          scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (pantalla.tipo === 'sesion') {
    const s = biblioteca.sesiones.find((x) => x.id === pantalla.id);
    if (!s) return <p className="text-zinc-400">La sesión ya no existe.</p>;
    return (
      <EditorSesion
        key={s.id}
        sesion={s}
        ejercicios={lista}
        onChange={upsertSesion}
        onVolver={() => setPantalla({ tipo: 'sesiones' })}
        onEliminar={() => { eliminarSesion(s.id); setPantalla({ tipo: 'sesiones' }); }}
        onDuplicar={() => {
          const base: Sesion = JSON.parse(JSON.stringify(s));
          const copia: Sesion = { ...base, id: 'se_' + uid(), titulo: tituloSesion(s) + ' (copia)', actualizadoEl: new Date().toISOString(), bloques: base.bloques.map((b) => ({ ...b, id: 'b_' + uid() })) };
          upsertSesion(copia);
          setPantalla({ tipo: 'sesion', id: copia.id });
          scrollTo({ top: 0 });
        }}
        onAbrirEjercicio={(id) => abrir(id, s.id)}
        onEjercicioChange={(e) => upsert({ ...e, actualizadoEl: new Date().toISOString() })}
      />
    );
  }

  if (pantalla.tipo === 'sesiones') {
    return (
      <>
        {selector}
        <ListaSesiones
          sesiones={biblioteca.sesiones}
          ejercicios={lista}
          onNueva={() => { const s = nuevaSesion(); upsertSesion(s); setPantalla({ tipo: 'sesion', id: s.id }); scrollTo({ top: 0 }); }}
          onAbrir={(id) => { setPantalla({ tipo: 'sesion', id }); scrollTo({ top: 0 }); }}
          onEliminar={eliminarSesion}
        />
      </>
    );
  }

  return (
    <>
      {selector}
      <Biblioteca
        ejercicios={lista}
        onNuevo={() => { setPantalla({ tipo: 'editor', borrador: nuevoEjercicio(sistemaActual), guardado: false, tocado: false }); scrollTo({ top: 0 }); }}
        onAbrir={(id) => abrir(id)}
        onDuplicar={duplicarYAbrir}
        onEliminar={eliminar}
        onFavorito={(id) => {
          const e = lista.find((x) => x.id === id);
          if (e) upsert({ ...e, favorito: !e.favorito, actualizadoEl: new Date().toISOString() });
        }}
      />
    </>
  );
}
