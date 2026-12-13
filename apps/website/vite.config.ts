import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiProxy = {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/uploads': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/sitemap.xml': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/robots.txt': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/llms.txt': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/.well-known/mcp': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    proxy: apiProxy,
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: true,
    proxy: apiProxy,
  },
});
