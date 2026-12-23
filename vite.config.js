import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createApiMiddleware } from './server-api.mjs';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'bookmode-api-middleware',
      configureServer(server) {
        server.middlewares.use(createApiMiddleware());
      },
      configurePreviewServer(server) {
        server.middlewares.use(createApiMiddleware());
      },
    },
  ],
  build: {
    outDir: 'dist',
    target: 'es2022',
  },
  optimizeDeps: {
    include: ['pdfjs-dist'],
  },
});
