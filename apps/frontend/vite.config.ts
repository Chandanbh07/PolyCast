import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

const proxy = {
  '/api/international-markets': {
    target: 'https://gamma-api.polymarket.com',
    changeOrigin: true,
    proxyTimeout: 6500,
    timeout: 6500,
    rewrite: (requestPath: string) => requestPath.replace('/api/international-markets', '/events'),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  preview: { proxy },
  server: {
    port: 5173,
    proxy,
  },
})
