import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  optimizeDeps: {
    include: ['three', 'qrcode']
  },
  server: {
    port: 5173,
    host: true
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        generador: resolve(__dirname, 'generador_qr.html'),
        test1: resolve(__dirname, 'test1_lab.html')
      }
    }
  }
});
