/// <reference lib="webworker" />
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { setCatchHandler, setDefaultHandler } from 'workbox-routing';
import { enviarFila } from './lib/fila';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

cleanupOutdatedCaches();
// Os parâmetros (?q=…) não mudam a página guardada
precacheAndRoute(self.__WB_MANIFEST, { ignoreURLParametersMatching: [/.*/], cleanURLs: false });

// Navegações fora da cópia (painel, endereços errados): rede e, sem ela, aviso
setDefaultHandler({ handle: ({ request }) => fetch(request) });
setCatchHandler(async ({ request }) =>
  (request.mode === 'navigate' && (await matchPrecache('/sem-rede/index.html'))) || Response.error());

self.addEventListener('sync' as never, ((e: ExtendableEvent & { tag: string }) => {
  if (e.tag === 'pen-uso')
    e.waitUntil(enviarFila().then((r) => { if (r === 'sem-rede') throw new Error('Tentar de novo mais tarde'); }));
}) as never);
