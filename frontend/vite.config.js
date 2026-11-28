import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// The browser talks to the backend through Vite's dev proxy (/api and /socket.io),
// so there are no CORS problems in development. Backend URL: VITE_BACKEND_URL
// (default http://localhost:5000).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backend = env.VITE_BACKEND_URL || 'http://localhost:5000'
  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/socket.io': { target: backend, changeOrigin: true, ws: true },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/socket.io': { target: backend, changeOrigin: true, ws: true },
      },
    },
  }
})
