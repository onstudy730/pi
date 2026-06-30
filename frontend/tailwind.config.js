/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      colors: {
        app:     '#f4f2ec',
        sidebar: '#fbfaf6',
        card:    '#ffffff',
        border:  '#ece9df',
        ink:     '#21201c',
        muted:   '#7a766c',
        faint:   '#9a958a',
        teal: {
          DEFAULT: '#15756b',
          bright:  '#46d6b4',
          tint:    '#d6ece8',
        },
        amber: {
          DEFAULT: '#d99214',
          text:    '#9a6a0c',
          tint:    '#f3e6cd',
        },
        danger: {
          DEFAULT: '#c0453c',
          text:    '#a8362e',
          tint:    '#f3dada',
        },
      },
      borderRadius: {
        card: '14px',
        ctrl: '10px',
        pill: '8px',
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(33,32,28,0.06), 0 1px 2px -1px rgba(33,32,28,0.04)',
        panel: '0 4px 16px 0 rgba(33,32,28,0.08)',
      },
    },
  },
  plugins: [],
};
