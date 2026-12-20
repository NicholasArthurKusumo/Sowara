import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

const DEFAULT_PROXY_TARGET = 'http://localhost:8000'
const DEFAULT_ALLOWED_HOSTS = [
  '.trycloudflare.com',
  '.ngrok-free.app',
  '.ngrok.app',
]

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const hosts = (env.VITE_ALLOWED_HOSTS || '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean)
  const network = {
    allowedHosts: hosts.length ? hosts : DEFAULT_ALLOWED_HOSTS,
    proxy: {
      '/api': {
        target: env.VITE_PROXY_TARGET || DEFAULT_PROXY_TARGET,
        changeOrigin: true,
      },
    },
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      babel({ presets: [reactCompilerPreset()] })
    ],
    server: network,
    preview: network,
  }
})
