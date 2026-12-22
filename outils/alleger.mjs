// Allège les modèles 3D. Usage : node outils/alleger.mjs <dossier glb> <dossier Poly Haven> <sortie>
// Dépendances (hors du jeu) : @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [glb, ph, sortie] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const g of ['male', 'female']) for (const [suffixe, ratio, erreur] of [['', 0.6, 0.0006], ['_loin', 0.12, 0.006]]) {
  const d = await io.read(`${glb}/${g}.glb`);
  if (suffixe) for (const n of d.getRoot().listNodes()) if (['yeux', 'casquette', 'cils', 'sourcils'].includes(n.getName())) n.dispose();
  await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: erreur, lockBorder: !suffixe }), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeWeight: 8 }));
  await io.write(`${sortie}/${g}${suffixe}.glb`, d);
}
for (const [n, ratio, erreur] of [['rock_moss_set_02', 0.05, 0.05], ['fern_02', 0.35, 0.05]]) {
  const d = await io.read(`${ph}/${n}/${n}.gltf`);
  for (const m of d.getRoot().listMaterials()) m.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setRoughnessFactor(0.95).setMetallicFactor(0);
  await d.transform(flatten(), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: erreur }), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${sortie}/${n === 'fern_02' ? 'fougeres' : 'rochers'}.glb`, d);
  console.log(n, d.getRoot().listMeshes().map(m => m.getName() + ' ' + m.listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0)).join(', '));
}
