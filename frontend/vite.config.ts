import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Khi phát triển: chuyển tiếp API về backend (dotnet run → http://localhost:5153)
const backend = process.env.API_URL ?? 'http://localhost:5153';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Cho phép import ?raw các file trong ../firmware (trang hướng dẫn Wokwi)
    fs: { allow: ['..'] },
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
    // Tách thư viện ra gói riêng: đổi code ứng dụng không làm người dùng phải tải lại thư viện
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-mantine', test: /node_modules[\\/]@mantine[\\/](core|hooks)/ },
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|@tanstack)[\\/]/ },
            { name: 'vendor-icons', test: /node_modules[\\/]@tabler[\\/]/ },
          ],
        },
      },
    },
  },
});
