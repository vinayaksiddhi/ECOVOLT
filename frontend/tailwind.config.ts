import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#EEF5F0',
          100: '#D8E8DD',
          200: '#B4D3BF',
          700: '#1C6447',
          800: '#144D36',
          900: '#0D3827',
          950: '#072217',
        },
        emeraldBrand: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
        },
        volt: {
          100: '#ECFCCB',
          300: '#BEF264',
          400: '#A3E635',
          500: '#84CC16',
          600: '#65A30D',
        },
        surface: {
          canvas: '#F6F5F0',
          card: '#FFFFFF',
          elevated: '#FBFBF9',
          muted: '#ECEFE9',
          sage: '#E2E9E1',
          border: '#D6DFD5',
        },
        charcoal: {
          950: '#0E1713',
          900: '#18231E',
          700: '#39463F',
          500: '#63716A',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(7 34 23 / 0.04), 0 6px 20px -8px rgb(7 34 23 / 0.06)',
        elevated: '0 10px 30px -12px rgb(7 34 23 / 0.12), 0 2px 6px -2px rgb(7 34 23 / 0.05)',
        dark: '0 24px 60px -20px rgb(7 34 23 / 0.55)',
      },
    },
  },
  plugins: [],
};

export default config;
