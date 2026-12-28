import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Сайт на GitHub лежить у папці, а не в корені, тому адреси файлів відносні.
  base: './',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5190 },
});
