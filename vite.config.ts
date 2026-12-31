import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/enjerr-smatch-solutions/',
  plugins: [react(), tailwindcss()],
});
