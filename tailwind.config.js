/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#071425', 900: '#0b1f3a', 800: '#102b4e', 700: '#173864', 600: '#1d4678' },
        gov: { 50: '#eef5fc', 100: '#d9e8f8', 500: '#2272c3', 600: '#1b5fa6', 700: '#154d88' },
        surface: '#f1f4f8',
        ink: { DEFAULT: '#14213a', soft: '#5b6678' },
        ok: { 50: '#e8f6ee', 600: '#15803d', 700: '#116530' },
        warn: { 50: '#fff6e0', 600: '#b45f06', 700: '#8f4a05' },
        bad: { 50: '#fdecee', 600: '#c02b3a', 700: '#9d2230' }
      },
      fontFamily: { sans: ['"Segoe UI"', 'system-ui', '-apple-system', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(16,43,78,.06), 0 1px 3px rgba(16,43,78,.05)', pop: '0 12px 32px rgba(11,31,58,.18)' },
      keyframes: {
        pageIn: { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        popIn: { from: { opacity: 0, transform: 'translateY(8px) scale(.98)' }, to: { opacity: 1, transform: 'none' } },
        toastIn: { from: { opacity: 0, transform: 'translateX(16px)' }, to: { opacity: 1, transform: 'none' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } }
      },
      animation: {
        page: 'pageIn .28s ease-out both', fade: 'fadeIn .2s ease-out both',
        pop: 'popIn .2s ease-out both', toast: 'toastIn .25s ease-out both'
      }
    }
  },
  plugins: []
};
