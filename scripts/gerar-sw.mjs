// Junta o service worker e a lista de ficheiros que ficam guardados no aparelho.
import { build } from 'esbuild';
import { injectManifest } from 'workbox-build';
import { rm } from 'node:fs/promises';

await build({ entryPoints: ['src/sw.ts'], outfile: 'dist/sw-base.js', bundle: true, minify: true, format: 'iife', target: 'es2020', define: { 'process.env.NODE_ENV': '"production"' } });
const { count, size, warnings } = await injectManifest({
  swSrc: 'dist/sw-base.js', swDest: 'dist/sw.js', globDirectory: 'dist',
  globPatterns: ['**/*.{html,js,css,json,svg,webmanifest}', 'icones/*.png', '_astro/*-latin-*.woff2'],
  globIgnores: ['sw*.js', 'painel/**', '404.html', '_astro/*latin-ext*', '_astro/*vietnamese*'],
  dontCacheBustURLsMatching: /^_astro\//,
  maximumFileSizeToCacheInBytes: 3_000_000,
});
await rm('dist/sw-base.js');
warnings.forEach((w) => console.warn(w));
if (count < 20) throw new Error('Poucos ficheiros na cópia offline: verifique a construção.');
console.log(`Cópia offline: ${count} ficheiros, ${(size / 1024).toFixed(0)} KB`);
