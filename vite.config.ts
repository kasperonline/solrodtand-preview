import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        behandlinger: resolve(__dirname, 'behandlinger.html'),
        priser: resolve(__dirname, 'priser.html'),
        omOs: resolve(__dirname, 'om-os.html'),
        personale: resolve(__dirname, 'personale.html'),
        kontakt: resolve(__dirname, 'kontakt.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          return undefined;
        },
      },
    },
  },
});
