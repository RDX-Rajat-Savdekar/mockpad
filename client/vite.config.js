import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Monaco's loader adds a global AMD `define`. Libraries that load after it, such as
// Excalidraw's, would register themselves there and export nothing to our bundle.
const define = { 'define.amd': 'false' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define,
  optimizeDeps: { rolldownOptions: { transform: { define } } }, // the same for the dev server
})
