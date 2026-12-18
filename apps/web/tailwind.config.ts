import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['var(--font-newsreader)', 'Iowan Old Style', 'Georgia', 'serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        paper: '#FAF9F6',
        rule: '#E6E3DC',
        ink: '#1A1917',
        'ink-2': '#57534E',
        'ink-3': '#78716C',
        teal: {
          DEFAULT: '#0F4C5C',
          deep: '#0B3B48',
          tint: '#EFF6F5',
        },
      },
      boxShadow: {
        paper: '0 1px 2px rgba(28, 25, 23, 0.04)',
        'paper-md': '0 1px 2px rgba(28, 25, 23, 0.05), 0 6px 20px -8px rgba(28, 25, 23, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
