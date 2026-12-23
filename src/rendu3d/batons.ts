import { MathUtils, Vector3, type Group, type Object3D } from 'three';
import { baton, LONG_BATON } from './equipement';
import { cadence, type Allure, type Foulee } from './foulee';

/**
 * Les bâtons en côte : bras et jambe opposés avancent ensemble. La pointe se plante un peu en arrière de la main, au moment où le pied
 * opposé se pose ; elle ne bouge plus, et c'est le corps qui passe devant. Puis elle décolle, le bâton traîne et repart devant.
 */
const DUREE = 0.58, S = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
interface Un { o: Object3D; c: 'l' | 'r'; x: 1 | -1; /** Pointe plantée, dans le monde. */ bout: Vector3; plante: boolean; /** Repart de là : main et pointe, dans le repère du coureur. */ de: { m: Vector3; p: Vector3 }; m: Vector3; p: Vector3 }
export class Batons {
  private l: Un[]; private sorti = 0; private a: Allure | null = null; private vit = 1.2;
  constructor(private f: Foulee, habiller: (o: Group) => void, private occupe: () => { c: 'l' | 'r'; /** Part du chemin vers l'autre main, 0 à 1. */ part: number; /** L'autre main tient les deux bâtons. */ lache: boolean } | null) {
    this.l = (['l', 'r'] as const).map(c => { const o = baton(); habiller(o); o.visible = false; f.racine.parent?.add(o); const x = c === 'l' ? 1 : -1, v = () => new Vector3(0.28 * x, 1, 0.2); return { o, c, x, bout: new Vector3(), plante: false, de: { m: v(), p: v() }, m: v(), p: v() } as Un; });
    f.batons = () => this.placer();
  }
  private pris() { const q = this.occupe(); return q?.lache ? q.c : null; }
  /** Où une main tient son bâton en ce moment : pour le passer à l'autre, ou le reprendre. */
  prise(c: 'l' | 'r') { const b = this.l.find(x => x.c === c)!; return { m: b.m.clone(), u: b.m.clone().sub(b.p).normalize() }; }
  ranger() { for (const b of this.l) b.o.removeFromParent(); this.f.batons = null; for (const c of ['l', 'r'] as const) { const b = this.f.bras[c]; if (this.pris() !== c) { b.poids = Math.min(b.poids, 0.9); b.axe = null; b.poing = null; b.souple = undefined; b.rayon = 0; } } }
  cacher(oui: boolean) { for (const b of this.l) { b.o.visible = !oui; b.plante = false; } }
  /** `a` nul : il est arrêté, bâtons plantés devant lui. */
  preparer(dt: number, a: Allure | null) { this.a = a; this.sorti = Math.min(1, this.sorti + dt / 0.55); this.vit = a?.vitesse ?? 0; this.cacher(false); }
  private placer() {
    const { f, a } = this, R = f.racine, e = f.echelle, L = LONG_BATON * e, pris = this.pris(), pos = R.position, sy = Math.sin(R.rotation.y), cy = Math.cos(R.rotation.y);
    const monde = (v: Vector3) => new Vector3(pos.x + v.x * cy + v.z * sy, pos.y + v.y, pos.z - v.x * sy + v.z * cy), local = (v: Vector3) => { const x = v.x - pos.x, z = v.z - pos.z; return new Vector3(x * cy - z * sy, v.y - pos.y, x * sy + z * cy); }, sol = (x: number, z: number) => { const w = monde(new Vector3(x, 0, z)); return f.sol(w.x, w.z) - pos.y; };
    const course = a ? this.vit / cadence(a) : 0, demi = MathUtils.clamp(0.13 + 0.09 * course, 0.15, 0.27), milieu = 0.17 + 0.95 * Math.max(0, (f.epaule('l').z + f.epaule('r').z) / 2 / e);
    for (const b of this.l) {
      const ph = (f.phase + (b.c === 'l' ? 0.5 : 0)) % 1, X = b.x * 0.3 * e, zA = (milieu + demi * 0.6) * e, zB = (milieu - demi) * e, av = 0.2 * e; let m: Vector3, p: Vector3;
      const pointe = (z: number) => new Vector3(X + b.x * 0.02, sol(X, z - av), z - av), main = (P: Vector3, z: number, x = X) => new Vector3(x, P.y + Math.sqrt(Math.max(0.2, L * L - (z - P.z) ** 2 - (x - P.x) ** 2)), z);
      if (!a || this.vit < 0.15) { p = new Vector3(X + b.x * 0.06, sol(X, 0.3), 0.3 * e); m = main(p, 0.24 * e); b.plante = false; b.de = { m: m.clone(), p: p.clone() }; }
      else if (ph < DUREE) { // Plantée : la pointe tient, la main recule le long du corps en poussant.
        if (!b.plante) { b.plante = true; b.bout = monde(pointe(zA)); } const u = ph / DUREE; p = local(b.bout); m = main(p, MathUtils.lerp(zA, zB, u * 0.8 + 0.2 * S(u)), X - b.x * 0.02 * u); b.de = { m: m.clone(), p: p.clone() };
      } else { // Retour : la main part devant, le bâton traîne puis se redresse avant de se replanter.
        b.plante = false; const u = (ph - DUREE) / (1 - DUREE), z = MathUtils.lerp(b.de.m.z, zA, S(u)), P1 = pointe(zA), h1 = main(P1, zA), D = b.de.m.clone().sub(b.de.p).normalize(), D1 = h1.clone().sub(P1).normalize(), d = D.lerp(D1, S((u - 0.12) / 0.88)); d.z += 0.22 * Math.sin(Math.PI * Math.min(1, u * 1.25)) * (u < 0.8 ? 1 : 0); d.normalize();
        m = new Vector3(X, MathUtils.lerp(b.de.m.y, h1.y, S(u)) + 0.03 * Math.sin(Math.PI * u), z); p = m.clone().addScaledVector(d, -L); const sous = sol(p.x, p.z) + 0.05 * Math.sin(Math.PI * u) - p.y; if (sous > 0) { m.y += sous; p.y += sous; }
      }
      { const oc = this.occupe(); if (oc) { // Une main occupée : l'autre porte les bâtons devant lui, pointes en arrière quand il avance.
        const k = S(oc.part * 1.25), porte = f.poitrine(new Vector3(b.x * 0.13, -0.11 + 0.015 * Math.sin(f.phase * Math.PI * 4), 0.36)), u = m.clone().sub(p).normalize(); m.lerp(porte, k);
        if (a && this.vit >= 0.15) { u.lerp(new Vector3(-b.x * 0.05, 0.9, 0.42).normalize(), k).normalize(); p.copy(m).addScaledVector(u, -L); const s = sol(p.x, p.z) + 0.03 * k - p.y; if (s > 0) p.y += s; }
      } }
      b.m = m; b.p = p; if (pris === b.c) continue; const B = f.bras[b.c]; B.but = m.clone(); B.axe = m.clone().sub(p).normalize(); B.paume = null; B.poids = S(this.sorti); B.rayon = 0.013 * e; B.poing = ph > DUREE * 0.85 && ph < 0.9 && a ? 0.82 : 0.98; B.souple = 0.8; B.bout = 0; B.coude = new Vector3(b.x * 0.55, -0.85, -0.4);
    }
  }
  /** Le bâton suit la main telle qu'elle est vraiment, pointe comprise. */
  suivre() {
    const { f } = this, R = f.racine, pris = this.pris(), k = 0.34 + 0.66 * S(this.sorti * 1.4); R.updateMatrixWorld(true);
    for (const b of this.l) {
      const c = pris === b.c ? (b.c === 'l' ? 'r' : 'l') : b.c, h = R.getObjectByName('hand_' + c)!, g = f.creux(c, 0.013 * f.echelle), m = h.localToWorld(g.p.clone()), autre = c !== b.c, B = autre ? this.l.find(x => x.c === c)! : b, sy = Math.sin(R.rotation.y), cy = Math.cos(R.rotation.y), P = B.p.clone();
      const oc = this.occupe(), pas = oc && oc.c === b.c && !autre ? oc.part : 0; if (pas) P.lerp(this.l.find(x => x !== b)!.p, pas); const bout = new Vector3(R.position.x + P.x * cy + P.z * sy, R.position.y + P.y, R.position.z - P.x * sy + P.z * cy), d = m.clone().sub(bout).normalize(); if (autre) m.add(new Vector3(cy, 0, -sy).multiplyScalar(b.x * 0.022));
      b.o.position.copy(m); b.o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d); b.o.scale.set(f.echelle, k * f.echelle, f.echelle);
    }
  }
}
