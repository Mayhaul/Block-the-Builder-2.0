/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#16130f',
        panel: '#211d17',
        panel2: '#2b261e',
        line: '#40372a',
        dirt: { DEFAULT: '#6b4226', light: '#8b5a2b' },
        moss: { DEFAULT: '#5d8a3a', light: '#8cc063', dark: '#3f6026' },
        gold: { DEFAULT: '#e6b422', soft: '#ffcc00' },
        stone: { DEFAULT: '#8b8b8b', light: '#c6c6c6', dark: '#373737' },
        ember: '#c0392b',
        ink: '#ece4d3',
        mute: '#a39a88',
      },
      fontFamily: {
        pixel: ['Minecraft', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        block: '3px 3px 0 rgba(0,0,0,0.45)',
        'block-lg': '5px 5px 0 rgba(0,0,0,0.5)',
        inset: 'inset 2px 2px 0 rgba(255,255,255,0.06), inset -2px -2px 0 rgba(0,0,0,0.25)',
      },
      keyframes: {
        'block-bounce': { '0%,80%,100%': { transform: 'translateY(0)', opacity: 0.5 }, '40%': { transform: 'translateY(-5px)', opacity: 1 } },
        'block-load': { '0%': { opacity: 0.25 }, '50%': { opacity: 1 }, '100%': { opacity: 0.25 } },
      },
      animation: {
        'block-bounce': 'block-bounce 1.2s infinite ease-in-out',
        'block-load': 'block-load 1.1s infinite ease-in-out',
      },
    },
  },
  plugins: [],
};
