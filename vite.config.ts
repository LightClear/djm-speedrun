import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { offline } from './scripts/offline';

export default defineConfig({
  base: './',
  plugins: [vue(), offline()],
});
