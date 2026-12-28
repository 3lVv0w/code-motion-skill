import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        studio: {
          canvas: '#0b0d10',
          deck: '#11151b',
          panel: '#161b23',
          hover: '#1c232d',
          inset: '#0d1015',
          hairline: '#252d3a',
          strong: '#364152',
        },
        ink: {
          DEFAULT: '#f2efe9',
          secondary: '#a8b3c2',
          muted: '#8592a4',
          dim: '#6e7b8c',
        },
        signal: {
          DEFAULT: '#ff4d2e',
          hover: '#ff6448',
          ink: '#ff7158',
        },
        lime: '#b8ff3b',
        amber: '#ffb020',
        cyan: '#38bdf8',
        violet: '#a78bfa',
      },
      fontFamily: {
        display: ['"Oswald"', '"Kanit"', '"IBM Plex Sans Thai"', 'sans-serif'],
        sans: ['"IBM Plex Sans Thai"', '"Kanit"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"IBM Plex Mono"', '"Space Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        deck: '0 18px 50px rgba(0, 0, 0, 0.55)',
      },
    },
  },
  plugins: [],
};

export default config;
