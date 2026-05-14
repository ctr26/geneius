import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Base path defaults to '/'; CI sets VITE_BASE to '/phylogenius/' for GitHub Pages.
const base = process.env.VITE_BASE ?? '/'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base,
})
