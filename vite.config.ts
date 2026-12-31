import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  root: 'web',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // Animatsiya kutubxonalari alohida faylda: sayt yangilansa ham brauzer ularni qayta yuklamaydi
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'motion', test: /node_modules[\\/](gsap|lenis)[\\/]/ }] } } },
  },
  server: {
    // `npm run dev:worker` (wrangler, 8787-port) bilan birga ishlatiladi
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
})
