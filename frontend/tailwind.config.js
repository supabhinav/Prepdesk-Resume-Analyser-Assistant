import defaultTheme from 'tailwindcss/defaultTheme'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', ...defaultTheme.fontFamily.sans],
        display: ['Fraunces', ...defaultTheme.fontFamily.serif],
      },
      colors: {
        // One accent colour: a deep, slightly muted green.
        brand: {
          50: '#effaf5',
          100: '#d8f3e6',
          200: '#b3e5cf',
          300: '#7fd0b1',
          400: '#48b38e',
          500: '#259673',
          600: '#17795c',
          700: '#14614b',
          800: '#134e3e',
          900: '#114034',
          950: '#08241d',
        },
        paper: '#f7f6f3',
        ink: {
          950: '#0f0f0e',
          900: '#161615',
          850: '#1c1c1a',
          800: '#232320',
          700: '#30302c',
          600: '#45443f',
        },
      },
      boxShadow: {
        soft: '0 1px 2px rgb(28 25 23 / 0.05)',
        frame: '0 1px 2px rgb(28 25 23 / 0.06), 0 8px 24px -12px rgb(28 25 23 / 0.18)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
