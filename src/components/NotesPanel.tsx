import { useRef } from 'react';

export function NotesPanel({ id, value, presets, onChange }: { id: string; value: string; presets: string[]; onChange: (v: string) => void }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const insert = (p: string) => {
    const head = `${p.toUpperCase()}: `;
    const next = value.trim() ? `${value.replace(/\s+$/, '')}\n${head}` : head;
    onChange(next);
    requestAnimationFrame(() => {
      const el = ta.current;
      if (el) { el.focus(); el.setSelectionRange(next.length, next.length); }
    });
  };
  return (
    <div className="rounded-xl border border-steel bg-void/60 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <label htmlFor={id} className="mr-1 font-display text-sm font-semibold text-snow">Notas tácticas</label>
        {presets.map((p) => (
          <button key={p} onClick={() => insert(p)}
            className="h-8 rounded-full border border-steel px-2.5 text-[13px] text-zinc-400 transition hover:border-lime-neon/60 hover:text-lime-neon">
            + {p}
          </button>
        ))}
      </div>
      <textarea
        ref={ta}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        placeholder="Consignas clave: triggers, hombre libre, superioridades por sector…"
        className="w-full resize-y rounded-lg border border-steel bg-graphite/80 px-3 py-2 font-mono text-[14px] leading-relaxed text-snow placeholder:text-zinc-500 focus:border-cyan-neon/70 focus:outline-none focus:ring-1 focus:ring-cyan-neon/40"
      />
    </div>
  );
}
