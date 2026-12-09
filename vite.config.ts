import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { createMusicStreamMiddleware } from './src/server/middleware/musicStream';

function musicRangePlugin(): Plugin {
  const handler = createMusicStreamMiddleware();
  return {
    name: 'dreamerize-music-range-stream',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  plugins: [react(), musicRangePlugin()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, './src/shared'),
      '@client': path.resolve(__dirname, './src/client')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      '/ws': {
        target: process.env.ROOMD_WS_TARGET || 'ws://localhost:3001',
        ws: true
      }
    }
  },
  build: {
    outDir: 'dist/client',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) return 'vendor-three';
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
            return 'vendor-react';
          }
          if (/[\\/]node_modules[\\/](lucide-react|zod)[\\/]/.test(id)) {
            return 'vendor-ui';
          }
          if (/[\\/]src[\\/]client[\\/]scene[\\/]avatars[\\/]/.test(id)) {
            return 'avatars-pack';
          }
          if (/[\\/]src[\\/]client[\\/]scene[\\/]environments[\\/]vietnam[\\/](north|hanoiIcons)[\\/]/.test(id)) {
            return 'vietnam-north';
          }
          if (/[\\/]src[\\/]client[\\/]scene[\\/]environments[\\/]vietnam[\\/](central|cauVangHaLong|mySonTayNguyen)[\\/]/.test(id)) {
            return 'vietnam-central';
          }
          if (/[\\/]src[\\/]client[\\/]scene[\\/]environments[\\/]vietnam[\\/](south|benThanhCaiRang)[\\/]/.test(id)) {
            return 'vietnam-south';
          }
          if (/[\\/]src[\\/]client[\\/]scene[\\/]environments[\\/]vietnam[\\/]referenceShow[\\/]/.test(id)) {
            return 'vietnam-reference';
          }
        }
      }
    }
  }
});
