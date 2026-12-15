import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// The FastAPI backend serves the built bundle in production. In development
// these API paths are proxied to it so the browser talks to one origin.
const API_PATHS = ['/health', '/model', '/battery', '/data', '/docs', '/openapi.json']

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_DEV_API_TARGET || 'http://127.0.0.1:8000'
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      proxy: Object.fromEntries(API_PATHS.map((path) => [path, { target, changeOrigin: true }])),
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 1200,
      rolldownOptions: {
        output: {
          advancedChunks: {
            groups: [
              { name: 'three', test: /node_modules[\\/](three|@react-three)/ },
              { name: 'echarts', test: /node_modules[\\/](echarts|zrender)/ },
            ],
          },
        },
      },
    },
  }
})
