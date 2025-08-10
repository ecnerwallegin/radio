import type { Config } from 'tailwindcss'

export default {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  theme: {
    extend: {
      colors: {
        background: 'hsl(222, 47%, 11%)',
        foreground: 'hsl(210, 40%, 96%)',
        brand: {
          DEFAULT: '#06b6d4',
          dark: '#0891b2'
        }
      }
    }
  },
  plugins: []
} satisfies Config
