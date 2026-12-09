/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Semantic theme colors using CSS variables
        surface: {
          DEFAULT: 'var(--color-surface)',
          secondary: 'var(--color-surface-secondary)',
        },
        content: {
          DEFAULT: 'var(--color-content)',
          secondary: 'var(--color-content-secondary)',
          muted: 'var(--color-content-muted)',
        },
        border: {
          DEFAULT: 'var(--color-border)',
        },
        error: {
          DEFAULT: 'var(--color-error)',
        },
        wall: 'var(--color-wall)',
        heading: 'var(--color-heading)',
        accent: 'var(--color-accent)',
        'on-accent': 'var(--color-on-accent)',
        eye: 'var(--color-eye)',
        pupil: 'var(--color-pupil)',
        hill: 'var(--color-hill)',
        'on-hill': 'var(--color-on-hill)',
      },
      fontFamily: {
        sans: ['"Instrument Sans Variable"', 'system-ui', 'sans-serif'],
        display: ['"Bagel Fat One"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}


