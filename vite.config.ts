import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1", // force IPv4
    port: 3000,        // change port
  },
   optimizeDeps: {
    include: ['react', 'react-dom', 'react-pdf', 'pdfjs-dist', 'warning', 'tiny-invariant', 'pako', '@pdf-lib/standard-fonts']
  },
  build: {
    commonjsOptions: {
      include: [/react/, /react-dom/, /react-pdf/, /pdfjs-dist/, /warning/, /tiny-invariant/, /pako/, /@pdf-lib/],
      // allow transforming mixed ESM/CJS modules so Rollup can detect named exports
      transformMixedEsModules: true
    }
  }
})
