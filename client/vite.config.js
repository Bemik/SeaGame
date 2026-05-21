import { defineConfig } from 'vite';

export default defineConfig({
  // Discord Activities are served from a proxied path like /.proxy/
  base: '/',
  server: {
    port: 5173,
    // Proxy /api calls to the Express server during development
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
