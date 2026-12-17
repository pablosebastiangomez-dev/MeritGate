import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/MeritGate/' : '/',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('@stellar/stellar-base') || id.includes('@stellar/js-xdr')) {
            return 'stellar-base';
          }
          if (id.includes('@stellar/')) {
            return 'stellar-sdk';
          }
          if (id.includes('react-dom') || id.includes('/react/')) {
            return 'react-vendor';
          }
          if (id.includes('lucide-react')) {
            return 'icons-vendor';
          }
          if (id.includes('qrcode') || id.includes('jsqr')) {
            return 'qr-vendor';
          }
          return 'vendor';
        },
      },
    },
  },
});
