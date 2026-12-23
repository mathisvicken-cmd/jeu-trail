// Allège le public et range tout le monde dans un seul fichier. Usage : node outils/foule-alleger.mjs <dossier de foule.py> <sortie>
import { readdirSync, mkdirSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { joinPrimitives, meshopt, simplifyPrimitive, unpartition, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [src, sortie] = process.argv.slice(2); await MeshoptEncoder.ready; await MeshoptSimplifier.ready; mkdirSync(sortie, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** Triangles gardés par matière : de près, puis de loin. */
const BUT = { tete: [1500, 260], corps: [620, 130], haut: [900, 170], bas: [520, 120], cheveux: [900, 260], chaussures: [220, 40], chapeau: [220, 60], yeux: [60, 0] };
const D = new Document(), B = D.createBuffer(), S = D.createScene(), os = {}, M = D.createMaterial('public');
for (const f of readdirSync(src).filter(f => f.endsWith('.glb')).sort()) {
  const nom = f.slice(0, -4), tri = [];
  for (const niveau of [0, 1]) {
    const d = await io.read(`${src}/${f}`), l = []; os[nom] = d.getRoot().listScenes()[0].getExtras().os;
    for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const n = p.getIndices().getCount() / 3, but = BUT[m.getName()][niveau]; if (!but) continue; weldPrimitive(p); if (n > but) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: but / n, error: niveau ? 0.08 : 0.02, lockBorder: !niveau && m.getName() !== 'cheveux' }); p.setMaterial(null); l.push(p); }
    const u = joinPrimitives(l), q = D.createPrimitive().setMaterial(M); tri.push(u.getIndices().getCount() / 3);
    const copie = a => D.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(B); q.setIndices(copie(u.getIndices())); for (const k of u.listSemantics()) q.setAttribute(k, copie(u.getAttribute(k)));
    S.addChild(D.createNode(`${nom}.${niveau}`).setMesh(D.createMesh(`${nom}.${niveau}`).addPrimitive(q)));
  }
  await sharp(`${src}/${nom}.png`).webp({ quality: 74, alphaQuality: 70, effort: 6 }).toFile(`${sortie}/${nom}.webp`); console.log(nom, ...tri);
}
S.setExtras({ os }); await D.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeWeight: 8 })); await io.write(`${sortie}/foule.glb`, D);
