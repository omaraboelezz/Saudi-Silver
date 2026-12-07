import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './', // مهم جداً للـ Electron
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;

          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('/node_modules/react-icons/')) {
            return 'vendor-icons';
          }
          if (
            id.includes('/node_modules/antd/') ||
            id.includes('/node_modules/@ant-design/') ||
            id.includes('/node_modules/@rc-component/') ||
            id.includes('/node_modules/rc-')
          ) {
            return 'vendor-admin-ui';
          }
          if (
            id.includes('/node_modules/@react-pdf/') ||
            id.includes('/node_modules/pdfkit/') ||
            id.includes('/node_modules/fontkit/')
          ) {
            return 'vendor-pdf';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
