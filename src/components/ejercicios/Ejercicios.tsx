import { useState } from 'react';
import type { BibliotecaEjercicios, Ejercicio } from '../../lib/ejercicios/types';
import { duplicar, nuevoEjercicio } from '../../lib/ejercicios/biblioteca';
import { Biblioteca } from './Biblioteca';
import { EditorEjercicio } from './EditorEjercicio';

interface Props {
  biblioteca: BibliotecaEjercicios;
  onChange: (fn: (b: BibliotecaEjercicios) => BibliotecaEjercicios) => void;
  sistemaActual: string;                  // sistema propio abierto: valor inicial del sistema de referencia
}

type Pantalla =
  | { tipo: 'biblioteca' }
  | { tipo: 'editor'; borrador: Ejercicio; guardado: boolean; tocado: boolean };

/** Pestaña "Ejercicios": navega entre la biblioteca y el editor. */
export function Ejercicios({ biblioteca, onChange, sistemaActual }: Props) {
  const [pantalla, setPantalla] = useState<Pantalla>({ tipo: 'biblioteca' });
  const lista = biblioteca.ejercicios;

  const upsert = (e: Ejercicio) =>
    onChange((b) => {
      const i = b.ejercicios.findIndex((x) => x.id === e.id);
      const ejercicios = i >= 0 ? b.ejercicios.map((x) => (x.id === e.id ? e : x)) : [e, ...b.ejercicios];
      return { ...b, ejercicios };
    });

  const eliminar = (id: string) => onChange((b) => ({ ...b, ejercicios: b.ejercicios.filter((x) => x.id !== id) }));

  const abrir = (id: string) => {
    const e = lista.find((x) => x.id === id);
    if (e) { setPantalla({ tipo: 'editor', borrador: e, guardado: true, tocado: false }); scrollTo({ top: 0 }); }
  };

  const duplicarYAbrir = (id: string) => {
    const e = lista.find((x) => x.id === id);
    if (!e) return;
    const copia = duplicar(e);
    upsert(copia);
    setPantalla({ tipo: 'editor', borrador: copia, guardado: true, tocado: false });
    scrollTo({ top: 0 });
  };

  if (pantalla.tipo === 'editor') {
    const { borrador, guardado } = pantalla;
    return (
      <EditorEjercicio
        key={borrador.id}
        ejercicio={borrador}
        guardado={guardado}
        cambiosSinGuardar={pantalla.tocado}
        onChange={(next) => {
          const e = { ...next, actualizadoEl: new Date().toISOString() };
          setPantalla({ ...pantalla, borrador: e, tocado: true });
          if (guardado) upsert(e);                      // los ya guardados se graban solos
        }}
        onGuardar={() => { upsert(borrador); setPantalla({ ...pantalla, guardado: true }); }}
        onVolver={() => setPantalla({ tipo: 'biblioteca' })}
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

  return (
    <Biblioteca
      ejercicios={lista}
      onNuevo={() => { setPantalla({ tipo: 'editor', borrador: nuevoEjercicio(sistemaActual), guardado: false, tocado: false }); scrollTo({ top: 0 }); }}
      onAbrir={abrir}
      onDuplicar={duplicarYAbrir}
      onEliminar={eliminar}
      onFavorito={(id) => {
        const e = lista.find((x) => x.id === id);
        if (e) upsert({ ...e, favorito: !e.favorito, actualizadoEl: new Date().toISOString() });
      }}
    />
  );
}
