import { useState } from 'react';
import type { AppData } from '../lib/types';
import { normalize } from '../lib/storage';
import { Icon } from './Icon';

export function DataModal({ mode, data, onClose, onImport }: {
  mode: 'export' | 'import';
  data: AppData;
  onClose: () => void;
  onImport: (d: AppData) => void;
}) {
  const json = JSON.stringify(data, null, 2);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const saved = Object.values(data.matchups).filter((m) => m.touched).length;

  const download = async () => {
    const d = new Date();
    const filename = `modelo-de-juego_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    try {
      // Dentro del visor de artefactos de Claude: capacidad "downloads"
      const host = (window as unknown as { claude?: { use: (n: string) => Promise<any> } }).claude;
      if (host?.use) {
        const dl = await host.use('downloads');
        if (dl) {
          await dl.save({ filename, data: json });
          setMsg({ ok: true, t: 'Archivo guardado.' });
          return;
        }
      }
      // Hosting normal (Vercel / Netlify)
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setMsg({ ok: true, t: 'Descarga iniciada. Si tu navegador la bloquea, usá “Copiar JSON”.' });
    } catch {
      setMsg({ ok: false, t: 'No se pudo descargar: usá “Copiar JSON”.' });
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setMsg({ ok: true, t: 'JSON copiado al portapapeles.' });
    } catch {
      setMsg({ ok: false, t: 'No se pudo copiar: seleccioná el texto y copialo manualmente.' });
    }
  };
  const readFile = async (f?: File) => {
    if (!f) return;
    setText(await f.text());
    setMsg(null);
  };
  const doImport = () => {
    try {
      const parsed = JSON.parse(text);
      if (parsed?.schema !== 'modelo-de-juego' || !parsed.matchups) throw new Error();
      onImport(normalize(parsed));
      onClose();
    } catch {
      setMsg({ ok: false, t: 'El archivo no es un respaldo válido de Modelo de Juego.' });
    }
  };

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="glass w-full max-w-2xl rounded-2xl p-5 shadow-neon" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-snow">
            {mode === 'export' ? 'Exportar estrategias' : 'Importar estrategias'}
          </h2>
          <button onClick={onClose} aria-label="Cerrar" className="grid h-10 w-10 place-items-center rounded-lg text-zinc-400 hover:text-snow">
            <Icon name="close" />
          </button>
        </div>

        {mode === 'export' ? (
          <>
            <p className="mb-3 text-sm text-zinc-400">
              Respaldo completo de los 45 enfrentamientos ({saved} con trabajo guardado), con sus cuatro pizarras y notas.
            </p>
            <textarea readOnly value={json} rows={10} id="export-json"
              className="w-full rounded-lg border border-steel bg-void px-3 py-2 font-mono text-[13px] text-zinc-300" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={download} className="btn-primary"><Icon name="download" />Descargar .json</button>
              <button onClick={copy} className="btn-ghost"><Icon name="copy" />Copiar JSON</button>
            </div>
          </>
        ) : (
          <>
            <p className="mb-3 text-sm text-zinc-400">
              Elegí un archivo .json o pegá el contenido. <span className="text-magenta-neon">Reemplaza todas las estrategias actuales.</span>
            </p>
            <label className="btn-ghost mb-3 inline-flex cursor-pointer">
              <Icon name="upload" />Elegir archivo
              <input type="file" accept="application/json,.json" className="hidden" id="import-file" onChange={(e) => readFile(e.target.files?.[0])} />
            </label>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} id="import-json" placeholder='{"schema":"modelo-de-juego", …}'
              className="w-full rounded-lg border border-steel bg-void px-3 py-2 font-mono text-[13px] text-zinc-300 focus:border-cyan-neon/70 focus:outline-none" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={doImport} disabled={!text.trim()} className="btn-primary disabled:opacity-40"><Icon name="check" />Importar y reemplazar</button>
              <button onClick={onClose} className="btn-ghost">Cancelar</button>
            </div>
          </>
        )}
        {msg && <p className={'mt-3 text-sm ' + (msg.ok ? 'text-lime-neon' : 'text-magenta-neon')}>{msg.t}</p>}
      </div>
    </div>
  );
}
