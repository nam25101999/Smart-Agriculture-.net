import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Khi phát triển: chuyển tiếp API về backend (dotnet run → http://localhost:5153)
const backend = process.env.API_URL ?? 'http://localhost:5153';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': backend,
      '/uploads': backend,
      '/trace': backend,
      '/health': backend,
      '/hubs': { target: backend, ws: true },
    },
  },
  build: {
    // Build thẳng vào wwwroot của API: một máy chủ phục vụ cả web lẫn API
    outDir: '../src/SmartFarm.Api/wwwroot',
    emptyOutDir: true,
  },
});
