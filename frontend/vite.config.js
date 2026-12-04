import { fileURLToPath } from 'node:url';
import { defineConfig, searchForWorkspaceRoot } from 'vite';
import react from '@vitejs/plugin-react';

const backendProxy = {
  '/api': 'http://127.0.0.1:8000',
  '/ready': 'http://127.0.0.1:8000',
  '/health': 'http://127.0.0.1:8000',
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: backendProxy,
    fs: {
      allow: [
        searchForWorkspaceRoot(process.cwd()),
        fileURLToPath(new URL('../demo/', import.meta.url)),
      ],
    },
  },
  preview: {
    port: 5173,
    strictPort: true,
    proxy: backendProxy,
  },
});
