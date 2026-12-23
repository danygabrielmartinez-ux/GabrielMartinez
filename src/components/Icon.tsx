const P: Record<string, string> = {
  move: 'M5 3l13 7-6 1.6L9.8 18z',
  arrow: 'M4 20L19 5M19 5h-7M19 5v7',
  line: 'M4 20l2.5-2.5M9 15l2.5-2.5M14 10l2.5-2.5M19 5l.5-.5',
  zone: 'M4 4h7v7H4zM13 13h7v7h-7z',
  text: 'M5 6V4h14v2M12 4v16M9 20h6',
  erase: 'M16 3l5 5-10 10H6l-3-3zM9 9l6 6M6 18h14',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  reset: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.7M4 4v5h5',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  shrink: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  grid: 'M4 4h16v16H4zM12 4v16M4 12h16',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  curve: 'M4 19C6 8 18 16 20 5',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5 9-10',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  back: 'M15 5l-7 7 7 7',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
};

export function Icon({ name, className = 'h-4 w-4' }: { name: keyof typeof P | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={P[name]} />
    </svg>
  );
}
