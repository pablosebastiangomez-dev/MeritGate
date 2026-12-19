/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F4EE',
        surface: '#FDFCF9',
        muted: '#EFECE3',
        hairline: '#E4DFD3',
        ink: {
          primary: '#0F1B2D',
          secondary: '#3D4C63',
          muted: '#64748B',
        },
        brand: {
          navy: '#0F1B2D',
          'navy-hover': '#1B2D47',
          gold: '#D4A12A',
          'gold-deep': '#A87B14',
          'gold-soft': '#FBF3DF',
          'gold-border': '#E4C982',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        accent: ['"Instrument Serif"', 'Georgia', 'serif'],
        serif: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
