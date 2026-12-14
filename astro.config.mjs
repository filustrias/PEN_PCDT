import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Todas as páginas são geradas na construção; o servidor (servidor/) trata das contas e do uso.
export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  integrations: [react()],
});
