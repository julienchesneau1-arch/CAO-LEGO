/** @type {import('tailwindcss').Config} */
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1f1d1a',
        paper: '#faf8f4',
        oak: { 50: '#f7f1e8', 100: '#efe3d0', 500: '#a8743f', 600: '#8c5f31', 700: '#6f4a25' },
      },
      fontFamily: { sans: ['ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'] },
    },
  },
  plugins: [],
};
