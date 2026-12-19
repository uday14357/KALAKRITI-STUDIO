/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#F8F4EF',
        beige: '#E8DCD1',
        rosebrown: {
          DEFAULT: '#A77B68',
          dark: '#926755',
          light: '#BFA091',
        },
        darkbrown: '#49372F',
        softborder: '#E7DED6',
        mutedtext: '#82766F',
      },
      fontFamily: {
        heading: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(73, 55, 47, 0.06)',
        card: '0 1px 3px rgba(73, 55, 47, 0.04), 0 4px 12px -4px rgba(73, 55, 47, 0.06)',
      },
    },
  },
  plugins: [],
}
