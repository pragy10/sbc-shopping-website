import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'

// Two entry points: the public shop (index.html) and the seller's admin app (admin.html).
// They are separate bundles so shoppers never download admin code.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
      },
    },
  },
  server: {
    // `npm run dev` serves the UI; API calls go to `wrangler pages dev` on 8788.
    proxy: {
      '/api': 'http://localhost:8788',
      '/img': 'http://localhost:8788',
    },
  },
})
