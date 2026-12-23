// @ts-ignore : lu par vitest, sous Node.
import { readFileSync } from 'node:fs';
import { DataTexture, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { recevoir } from '../src/rendu3d/mouvements';
import type { Textures } from '../src/rendu3d/terrain';

/** Les vrais personnages du jeu, sans écran : de quoi mesurer leurs gestes dans un test. */
const buf = (f: string) => { const b = readFileSync(new URL('../public/3d/' + f, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const g = globalThis as unknown as Record<string, unknown>; g.self ??= globalThis;
const rien = (): unknown => new Proxy(() => rien(), { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : rien()), set: () => true });
g.document ??= { createElement: () => ({ width: 1, height: 1, getContext: rien, style: {} }) };
export const textures = new Proxy({}, { get: (o: Record<string, unknown>, k: string) => (o[k] ??= new DataTexture()) }) as unknown as Textures;
const deja: Record<string, Promise<Object3D>> = {}; let lu = false;
export async function modele(nom: 'male' | 'female'): Promise<Object3D> { if (!lu) { recevoir(buf('mouvements.bin')); lu = true; } await MeshoptDecoder.ready; return (deja[nom] ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf(nom + '.glb'), '').then(x => x.scene)); }
