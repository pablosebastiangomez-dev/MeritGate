/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f5f3ec',
        surface: '#fdfcf8',
        muted: '#efece3',
        hairline: '#e4dfcf',
        ink: {
          primary: '#111827',
          secondary: '#4b5563',
          muted: '#6b7280',
        },
        brand: {
          navy: '#111827',
          'navy-hover': '#1f2937',
          gold: '#c9a227',
          'gold-deep': '#9a7b12',
          'gold-soft': '#f8f0d4',
          'gold-border': '#c9a227',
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
