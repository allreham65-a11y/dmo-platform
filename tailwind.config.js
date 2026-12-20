/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', 'sans-serif'],
      },
      colors: {
        dmo: {
          dark: '#0F3D3E',
          mid: '#155453',
          teal: '#1B6B68',
          bg: '#F6F8F7',
        },
      },
    },
  },
  plugins: [],
};
