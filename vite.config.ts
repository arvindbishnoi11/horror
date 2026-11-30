import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The game is a static SPA intended for Cloudflare Pages.
// `allowedHosts: true` keeps the sandbox preview host working.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true, cors: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: {
    target: 'es2020',
    assetsInlineLimit: 2048,
    chunkSizeWarningLimit: 2600,
    rollupOptions: {
      output: {
        // rolldown (vite 8) requires a function here, not a package map
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@dimforge') || id.includes('@react-three/rapier')) return 'rapier';
          if (id.includes('@react-three/drei')) return 'drei';
          if (id.includes('@react-three/fiber') || id.includes('its-fine')) return 'r3f';
          if (id.includes('three')) return 'three';
          return 'vendor';
        },
      },
    },
  },
});
