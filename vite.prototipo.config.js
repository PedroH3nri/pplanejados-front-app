import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Build do protótipo navegável (fora do app): npx vite build -c vite.prototipo.config.js
export default defineConfig({
  root: fileURLToPath(new URL('./prototipo/sketchup', import.meta.url)),
  base: './',
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { outDir: fileURLToPath(new URL('./dist-prototipo', import.meta.url)), emptyOutDir: true, assetsInlineLimit: 0 },
})
