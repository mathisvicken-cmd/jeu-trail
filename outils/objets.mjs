// Allège les objets scannés de Poly Haven (CC0). Usage : node outils/objets.mjs <dossier Poly Haven> <sortie>
// Dépendances (hors du jeu) : @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';
const [ph, sortie] = process.argv.slice(2); await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const [n, nom, tris, taille] of [['folding_wooden_stool', 'tabouret', 2600, 512], ['wicker_basket_01', 'panier', 5200, 512], ['wooden_bucket_01', 'seau', 2600, 512], ['wooden_crate_01', 'caisse', 2400, 512], ['wine_barrel_01', 'tonneau', 7000, 512], ['vintage_radio_transceiver', 'appareil', 7000, 512]]) {
  const d = await io.read(`${ph}/${n}/${n}.gltf`), total = () => d.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((a, p) => a + p.getIndices().getCount() / 3, 0), t0 = total();
  // La radio perd son micro et son antenne : il ne reste que le coffre et ses cadrans.
  if (nom === 'appareil') for (const x of d.getRoot().listNodes()) if (/antenna|cable|micro|morse|plug/.test(x.getName())) x.dispose();
  for (const m of d.getRoot().listMaterials()) m.setOcclusionTexture(null);
  await d.transform(flatten(), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, tris / t0), error: 0.02 }), join(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [taille, taille], quality: 80 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${sortie}/${nom}.glb`, d); console.log(nom, t0, '→', Math.round(total()), Math.round(statSync(`${sortie}/${nom}.glb`).size / 1024) + ' Ko');
}
