// Compresse les animaux (déjà lissés). Usage : node outils/betes.mjs <dossier glb> <sortie>
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, resample, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
const [de, vers] = process.argv.slice(2); await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); fs.mkdirSync(vers, { recursive: true });
for (const f of fs.readdirSync(de).filter(f => f.endsWith('.glb'))) {
  const d = await io.read(`${de}/${f}`); await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: f === 'aigle.glb' ? 0.14 : 1, error: f === 'aigle.glb' ? 0.02 : 0.0001 }), resample(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${vers}/${f}`, d); console.log(f, Math.round(fs.statSync(`${vers}/${f}`).size / 1024), 'Ko');
}
