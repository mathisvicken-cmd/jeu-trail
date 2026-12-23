import { defineConfig } from 'vite';
// base relative : le jeu marche sous https://<compte>.github.io/jeu-trail/ comme en local. Le jeu, plus les pages de contrôle.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900, rolldownOptions: { input: ['index.html', 'atelier.html', 'image.html', 'ecoute.html'] } } });
