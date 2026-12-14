import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  define: { __APP_BUILD__: JSON.stringify(Number(process.env.APP_BUILD ?? 0) || 0) },
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist', target: 'es2020' },
});
