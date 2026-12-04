import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#14283c',
          deep: '#0c1a28',
        },
        brass: {
          DEFAULT: '#a56b22',
          soft: '#f6ecd8',
        },
        paper: '#f4f1ea',
        ink: '#1c1917',
      },
      boxShadow: {
        card: '0 1px 2px rgba(20, 40, 60, 0.05), 0 10px 28px rgba(20, 40, 60, 0.05)',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}

export default config
