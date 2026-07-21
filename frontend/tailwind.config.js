module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './index.html'],
  theme: {
    extend: {
      colors: {
        bg: '#0b0b10',
        stroke: '#e8e8ea',
        accent: '#5eead4',
      },
      fontFamily: {
        mono: ['ui-monospace', 'JetBrains Mono', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
