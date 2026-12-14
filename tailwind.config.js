/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#09090B',
        graphite: '#141418',
        steel: '#27272A',
        snow: '#FAFAFA',
        cyan: { neon: '#00F0FF' },
        lime: { neon: '#39FF14' },
        magenta: { neon: '#FF2A85' },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        neon: '0 0 0 1px rgba(0,240,255,.55), 0 0 18px rgba(0,240,255,.25)',
        magenta: '0 0 0 1px rgba(255,42,133,.6), 0 0 18px rgba(255,42,133,.25)',
      },
    },
  },
  plugins: [],
};
