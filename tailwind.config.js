/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        pergamino: '#F7F3EB',
        cuero: '#D6C7B2',
        yerba: {
          DEFAULT: '#2D5A27',
          hoja: '#4A7C44',
          oscuro: '#1F401B',
          suave: '#E8F0E6',
        },
        calabaza: {
          DEFAULT: '#7C4D2B',
          suave: '#F3EAE2',
        },
        bombilla: {
          DEFAULT: '#C8963E',
          claro: '#FBF3E2',
        },
        tinta: '#231A12',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 2px 10px -2px rgba(35, 26, 18, 0.08), 0 1px 3px rgba(35, 26, 18, 0.05)',
        stamp: '0 4px 0 0 #1F401B',
        'stamp-gold': '0 4px 0 0 #9A7029',
        'stamp-leather': '0 4px 0 0 #58351C',
      },
      keyframes: {
        'pop-in': {
          '0%': { transform: 'scale(0.85)', opacity: '0' },
          '70%': { transform: 'scale(1.04)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'pulse-soft': {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.04)', opacity: '0.88' },
        },
        'steam': {
          '0%': { transform: 'translateY(0) scale(1)', opacity: '0.7' },
          '100%': { transform: 'translateY(-14px) scale(1.25)', opacity: '0' },
        },
      },
      animation: {
        'pop-in': 'pop-in 0.3s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'pulse-soft': 'pulse-soft 2s ease-in-out infinite',
        'steam': 'steam 2s ease-out infinite',
      },
    },
  },
  plugins: [],
};
