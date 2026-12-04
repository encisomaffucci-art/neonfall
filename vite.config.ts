import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5180,
    strictPort: true,
    // Туннель (Cloudflare/Tailscale) приходит с чужим Host-заголовком.
    allowedHosts: true,
    // На Windows watcher иногда пропускает быстрые правки — polling надёжнее.
    watch: {
      usePolling: true,
      interval: 300,
    },
  },
  preview: {
    host: true,
    port: 5180,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    target: 'es2020',
  },
})
