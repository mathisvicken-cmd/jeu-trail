import { defineConfig } from 'vite';
// base relative : le jeu marche sous https://<compte>.github.io/jeu-trail/ comme en local.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
