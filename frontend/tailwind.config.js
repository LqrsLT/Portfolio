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
        // the terminal's claude easter egg, Claude Code's own orange
        claude: '#d97757',
      },
      fontFamily: {
        mono: [
          [
            '"JetBrains Mono"',
            'ui-monospace',
            'SFMono-Regular',
            'Menlo',
            'monospace',
          ],
          // calt off: the font joins ++, -> and == into one glyph, and C++ should read
          // as C++. Form fields inherit it, so the terminal's input line does too.
          { fontFeatureSettings: '"calt" 0' },
        ],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        // shrink first, so the spin never pokes out of the viewport
        'barrel-roll': {
          '0%': { transform: 'rotate(0deg) scale(1)' },
          '15%': { transform: 'rotate(0deg) scale(0.4)' },
          '85%': { transform: 'rotate(360deg) scale(0.4)' },
          '100%': { transform: 'rotate(360deg) scale(1)' },
        },
        // a backflip: over the top and back, small enough to clear the edges
        flip: {
          '0%': { transform: 'perspective(1200px) rotateX(0deg) scale(1)' },
          '15%': { transform: 'perspective(1200px) rotateX(0deg) scale(0.5)' },
          '85%': {
            transform: 'perspective(1200px) rotateX(360deg) scale(0.5)',
          },
          '100%': { transform: 'perspective(1200px) rotateX(360deg) scale(1)' },
        },
      },
      animation: {
        'barrel-roll': 'barrel-roll 1.6s ease-in-out',
        flip: 'flip 1.6s ease-in-out',
      },
      boxShadow: {
        // focus halo, matches the accent border on focused windows
        focus: `0 0 0 1px ${accent}, 0 0 20px -6px ${accent}`,
      },
    },
  },
  plugins: [],
};
