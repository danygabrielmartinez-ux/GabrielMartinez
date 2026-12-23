import { useEffect, useRef, useState } from 'react';

/**
 * Dictado por voz (Web Speech API, en español). Va agregando al texto lo que se dicta.
 * Funciona en Chrome / Edge / Android y Safari reciente; si el navegador no lo permite,
 * muestra cómo usar el micrófono del teclado del celular.
 */
type Reconocedor = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((ev: { error: string }) => void) | null;
  start: () => void; stop: () => void;
};

const Constructor = (): (new () => Reconocedor) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export function BotonDictado({ texto, onTexto }: { texto: string; onTexto: (t: string) => void }) {
  const [escuchando, setEscuchando] = useState(false);
  const [parcial, setParcial] = useState('');
  const [aviso, setAviso] = useState('');
  const rec = useRef<Reconocedor | null>(null);
  const base = useRef(texto);
  const actual = useRef(texto);
  actual.current = texto;

  useEffect(() => () => rec.current?.stop(), []);

  const empezar = () => {
    const C = Constructor();
    if (!C) { setAviso('Este navegador no permite dictado. En el celular podés tocar el micrófono del teclado.'); return; }
    const r = new C();
    r.lang = 'es-AR';
    r.continuous = true;
    r.interimResults = true;
    base.current = actual.current;
    r.onresult = (ev) => {
      let fin = '', interino = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) fin += res[0].transcript; else interino += res[0].transcript;
      }
      if (fin) {
        const b = base.current.trimEnd();
        const sep = !b ? '' : /[.!?]$/.test(b) ? ' ' : '. ';
        base.current = b;
        const frase = fin.trim();
        base.current = base.current + sep + frase.charAt(0).toUpperCase() + frase.slice(1) + '.';
        onTexto(base.current);
      }
      setParcial(interino);
    };
    r.onerror = (ev) => {
      setAviso(ev.error === 'not-allowed' ? 'Hay que permitir el micrófono para dictar.' : ev.error === 'no-speech' ? '' : 'No se pudo usar el micrófono.');
    };
    r.onend = () => { setEscuchando(false); setParcial(''); };
    try { r.start(); rec.current = r; setEscuchando(true); setAviso(''); } catch { setAviso('No se pudo iniciar el dictado.'); }
  };

  const parar = () => { rec.current?.stop(); setEscuchando(false); };

  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={escuchando ? parar : empezar} aria-pressed={escuchando}
        className={'flex h-10 items-center gap-2 self-start rounded-lg border px-3 text-sm font-semibold transition ' +
          (escuchando ? 'animate-pulse border-magenta-neon bg-magenta-neon/15 text-magenta-neon' : 'border-steel text-zinc-300 hover:text-snow')}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
        </svg>
        {escuchando ? 'Escuchando… tocá para terminar' : 'Dictar nota'}
      </button>
      {parcial && <p className="text-[13px] italic text-zinc-400">{parcial}…</p>}
      {aviso && <p className="text-[12px] text-[#FFB020]" role="status">{aviso}</p>}
    </div>
  );
}
