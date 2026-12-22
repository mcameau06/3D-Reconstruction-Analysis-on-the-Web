import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/3D-Reconstruction-Analysis-on-the-Web/',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  optimizeDeps: {
    exclude: ['colmap-wasm', 'onnxruntime-web', 'splat.js'],
  },
})
