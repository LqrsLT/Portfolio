// single source of truth for the accent, reused by the focus glow below
const accent = '#22d3ee';

module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './index.html'],
  theme: {
    extend: {
      colors: {
        bg: '#0b0b10',
        stroke: '#e8e8ea',
        accent,
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        // focus halo, matches the accent border on focused windows
        focus: `0 0 0 1px ${accent}, 0 0 20px -6px ${accent}`,
      },
    },
  },
  plugins: [],
};
