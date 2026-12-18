import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

import vercel from '@astrojs/vercel';

export default defineConfig({
  output: 'server',
  integrations: [react()],

  vite: {
    plugins: [tailwind()],
    resolve: {
      // "@/shared/api" -> src/shared/api (arquitectura FSD: se importa por capa, no con ../../..)
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
  },

  adapter: vercel(),
});
