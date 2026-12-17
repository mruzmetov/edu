import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Demo build (`npm run build:demo`): nisbiy yo'llar, API brauzer ichida taqlid qilinadi
const demo = process.env.VITE_DEMO === '1'

export default defineConfig({
  root: 'web',
  base: demo ? './' : '/',
  plugins: [react(), tailwindcss()],
  build: { outDir: demo ? '../dist-demo' : '../dist', emptyOutDir: true },
  server: {
    // `npm run dev:worker` (wrangler, 8787-port) bilan birga ishlatiladi
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
})
