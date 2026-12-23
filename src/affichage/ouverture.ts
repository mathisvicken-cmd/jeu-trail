import { html, nothing } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import { COURSES } from '../donnees/courses';
import { EVENEMENTS } from '../donnees/evenementsCourse';
import type { Allures } from '../rendu3d/coureur';
import type { Direct } from '../rendu3d/direct';
import { nouvelleCarriere } from '../simulation/carriere';
import { MoteurCourse } from '../simulation/course';
import type { Coureur } from '../simulation/types';
import { Oreilles } from './ambiance';
import { jeu } from './jeu';
import { reglages } from './reglages';
import { ambiance, apprendre, charger, jouer, ouverture } from './sons';
import { gestuelle, parlant, type Tableau } from './toile';
import { chut, Dialogues, dire, parole, REPLIQUES } from './voix';

/**
 * Deux débuts à comparer, avant la création du coureur : `?debut=a` (en pleine montée) et `?debut=b` (la petite histoire).
 * Rien de ce qui s'y joue n'est enregistré : après la création, la partie est la même que sans ouverture.
 */
export type Debut = 'a' | 'b';
/** Celui qu'on voit avant d'avoir créé le sien : l'allure proposée à la création, et un prénom d'attente. */
type Silhouette = Pick<Coureur, 'tenue' | 'peau' | 'coiffure' | 'cheveux' | 'femme'>;
const PRENOM = 'Camille', AVANT = 'Quatre semaines plus tôt…';
let quel: Debut = 'a', fini: () => void = () => {}, soi: Silhouette, cle = 'seuil', noir = false, minuterie = 0;
const attendre = (s: number, f: () => void) => { clearTimeout(minuterie); minuterie = window.setTimeout(f, s * 1000); };

export function ouvrir(d: Debut, qui: Silhouette, f: () => void): void {
  quel = d; soi = qui; fini = f; cle = 'seuil'; noir = false; choisi = ''; jeu.ecran = 'ouverture'; parlant(() => (parole?.id.startsWith('vie.') ? ouverture() * 0.72 : 0));
  if (d === 'a' && reglages.q !== 'sans') void preparer(); jeu.dessiner();
}
function partir() { fermer(); fini(); }
/** Range tout : la 3D, les voix, les minuteries. */
function fermer() { clearTimeout(minuterie); chut(); fermer3d(); parlant(() => 0); noir = false; }
/** Le noir, la phrase, puis la création. */
function retour() { if (noir) return; noir = true; chut(); ambiance({ vent: 0.25 }, 1.4); jeu.dessiner(); attendre(4.2, partir); }

/* ---------- A : en pleine montée ---------- */
/** Mètres de lancée avant la ligne de départ, comme `ELAN` dans `direct.ts`. */
const ELAN = 26, SECTION = 2, /** Inès attend plus haut que l'endroit où l'on choisit. */ HAUT = 19;
type Temps = 'monte' | 'suite' | 'paye' | 'souffle' | 'ines' | 'fin';
let D: Direct | null = null, m: MoteurCourse | null = null, scene: HTMLElement | null = null, oreilles: Oreilles | null = null, voix: Dialogues | null = null, image = 0, avant = 0, tour = 0, part = 0, prete = false, veut = false, temps: Temps = 'monte', t = 0, sIci = 0, choisi = '', pris = '', siffle = 0, dessin = 0, fil = '';
const JAMBES: Record<Temps, string> = { monte: 'Tu as les jambes pleines. Le col est encore loin.', suite: '', paye: '', souffle: '', ines: '', fin: '' };

export function moteurDe(qui: Silhouette): MoteurCourse {
  const course = COURSES.melezes, k = nouvelleCarriere({ ...qui, prenom: PRENOM, temperament: 'cogiteur', passe: 'foot', graine: 7 }).coureur;
  const M = new MoteurCourse({ coureur: k, course, meteo: { temperature: 21, pluie: false, vent: 14 }, sac: { chaussures: 'placard', objets: ['montre'], eau: 500, aliments: { gel: 0, compote: 0, barre: 0 } }, dejeuner: 'habituel', graine: 7 });
  // Une seule rencontre, à cet endroit : le 118. Le reste de la course n'existe pas.
  const i = M as unknown as { rencontres: { id: string; section: number; position: number }[]; vus: Set<string>; finCreux: number }; let d0 = 0; for (let n = 0; n < SECTION; n++) d0 += course.sections[n].longueur;
  const pos = (Math.ceil((d0 + 420) / 20) * 20 - d0) / course.sections[SECTION].longueur; i.rencontres = [{ id: 'rival', section: SECTION, position: pos }]; i.finCreux = 1e12;
  course.sections.forEach((s, n) => { M.decisions[`effort:${n}`] = n === SECTION ? 'soutenu' : 'regulier'; M.decisions[`style:${n}`] = s.denivele > 0 ? 'mixte' : 'normal'; i.vus.add(`ravito:${n}`); });
  const but = d0 + pos * course.sections[SECTION].longueur - 20; while (M.etat.d < but - 0.5 && !M.demande) { M.etat.creux = null; M.avancer(0.01); } M.messages.length = 0; return M;
}
async function preparer() {
  const n = ++tour; part = 0; prete = false; veut = false; temps = 'monte'; t = 0; siffle = 0; fil = '';
  scene = document.createElement('div'); scene.className = 'scene3d'; scene.style.backgroundImage = `url(${import.meta.env.BASE_URL}fonds/melezes.webp)`; const c = document.createElement('canvas'); scene.append(c); document.body.append(scene); document.body.classList.add('en3d'); let d: Direct | null = null;
  try {
    const { Direct } = await import('../rendu3d/direct'); if (n !== tour) return; m = moteurDe(soi); d = new Direct(c, reglages.q === 'sans' ? 'legere' : reglages.q, m); c.addEventListener('webglcontextlost', () => { if (n === tour) sans3d(); });
    await d.charger(p => { if (n === tour) { part = p; jeu.dessiner(); } }); if (n !== tour) { d.fermer(); return; }
    D = d; d.jusque = 1e9; d.s += 5; d.d += 5; sIci = ELAN + (Math.floor(m.etat.d / 20) + 1) * 20; d.monde.jouer('ines', sIci + HAUT, d.s);
    // Personne d'autre dans le mur : on est seul avec ses jambes, et le 118 se remarque.
    for (const o of d.monde.autres) if (!o.role) { o.la = false; o.attente = 1e9; o.c.racine.visible = false; }
    oreilles = new Oreilles(d, m); voix = new Dialogues(d, m); voix.seul = true; prete = true; if (import.meta.env.DEV) Object.assign(window, { ouvertureA: { d, m } });
    d.image(0.016, { pause: true, rythme: 1 }); if (veut) commencer(); else jeu.dessiner();
  } catch (e) { console.error(e); d?.fermer(); if (n === tour) sans3d(); }
}
/** Sans 3D, la même scène se lit en trois cartes. */
function sans3d() { const commence = veut; fermer3d(); cle = commence ? 'monte' : 'seuil'; jeu.dessiner(); }
function fermer3d() { tour++; cancelAnimationFrame(image); image = 0; oreilles?.fermer(); oreilles = null; voix?.fermer(); voix = null; D?.fermer(); D = null; m = null; scene?.remove(); scene = null; prete = false; document.body.classList.remove('en3d', 'mou'); }
function commencer() {
  veut = true; if (!scene) { cle = 'monte'; jeu.dessiner(); return; } if (!prete) { jeu.dessiner(); return; }
  charger('sifflote', 'souffle', 'souffleF', 'rires'); apprendre('ev.rival.0', 'ev.rival.suivre', 'ev.rival.laisser.b', 'ev.ines.0'); scene.classList.add('prete'); document.body.classList.add('mou'); cle = 'course'; avant = performance.now(); image = requestAnimationFrame(boucle); jeu.dessiner();
}
const aller_ = (x: Temps) => { temps = x; t = 0; };
function siffler(v = 1) { const a = D?.monde.plateaux.rival?.court.ananas; if (!a) return; const p = a.c.foulee.racine.position, o = D!.monde.voixDe(p.x, p.z); jouer('sifflote', Math.min(1, o.v * v), o.place, { tard: 1500 }); siffle = 7; }
function boucle(x: number) {
  if (!D || !m || !image) return; image = requestAnimationFrame(boucle); const dt = Math.max(0, Math.min(0.25, (x - avant) / 1000)); avant = x; if (document.hidden) return;
  const e = m.etat, q = D.occupe ? null : m.demande, R = D.monde.plateaux.rival, I = D.monde.plateaux.ines; D.monde.marge = q ? 0.34 : 0;
  // Il est à bout, et il le reste : c'est tout le sujet de la scène.
  e.reserve = 0.1; e.creux = null; e.eau = 90;
  D.image(dt, { pause: false, rythme: 1 }); oreilles?.maj(dt, false, !!q); voix?.maj(dt, false, pris ? null : q); if (!q) t += dt; siffle -= dt;
  if (temps === 'monte') {
    if (t > 0.8 && t - dt <= 0.8) D.mots.push('mal'); const ap = D.approche;
    if (siffle < -2 && !parole && ap && t > 2.6 && !choisi) { fil = 'Derrière toi, quelqu’un sifflote. Dans une côte.'; siffler(1.2); }
    if (!m.demande && choisi) aller_('suite');
  } else if (temps === 'suite') {
    // Le geste choisi se joue, on se répond, puis vient ce que ça coûte.
    if (!D.enAction && !D.echange?.()) {
      if (choisi === 'suivre') { aller_('paye'); R?.role('ananas', 3.1); fil = 'Vingt pas à son rythme. Au vingt et unième, plus rien.'; D.agir([{ dur: 5, geste: 'souffler', allure: 0, angle: 0.6, zoom: 0.85, son: soi.femme ? 'souffleF' : 'souffle', mot: 'creux', dit: 1.4 }], D.s, R!); siffler(0.9); }
      else { aller_('paye'); R?.role('ananas', 2.7); fil = 'Ton pas. Ton souffle. Il s’éloigne, et ce n’est pas grave.'; siffler(0.8); }
    }
  } else if (temps === 'paye') {
    if (choisi === 'laisser' && t > 4.5) { R?.role('ananas', 1, undefined, { marche: true }); fil = 'Plus haut, il a cessé de siffler. L’écart ne bouge plus.'; aller_('souffle'); }
    else if (choisi === 'suivre' && !D.enAction && t > 1) { fil = 'Il siffle toujours, là-haut. Toi, tu repars de zéro.'; aller_('souffle'); }
  } else if (temps === 'souffle') { if (sIci + HAUT + 11.5 - D.s < 14 || t > 6) { fil = ''; aller_('ines'); document.body.classList.remove('mou'); voix?.repliquer(['ev.ines.0'], 'ines'); if (I) D.agir([{ a: D.s - I.sR + 6, main: ['r', 'haut'], regard: -0.7, v: 1.12, son: 'rires' }, { dur: 3, v: 1.15 }], I.sR, I); } }
  else if (temps === 'ines') { if (t > 6 || (t > 4.2 && !D.echange?.() && !parole)) { aller_('fin'); retour(); } }
  if (noir && t > 1.6) { fermer3d(); jeu.dessiner(); return; }
  if (x - dessin > 110) { dessin = x; jeu.dessiner(); }
}
function choisirA(id: string) { if (pris || !m || !D) return; pris = id; jeu.dessiner(); setTimeout(() => { pris = ''; if (!D || !m || m.demande?.cle !== 'ev:rival') return; choisi = id; fil = ''; D.repondre({ 'ev:rival': id }); const R = D.monde.plateaux.rival;
  // Il garde vraiment son pas : c'est l'autre qui s'en va.
  if (id === 'laisser') D.agir([{ dur: 2.2, main: ['r', 'pouce'], allure: 0.95, marche: true, dit: 0.3, fait: () => R?.role('ananas', 2.5) }], D.s, R!); jeu.dessiner(); }, 340); }
const RISQUES: Record<string, string> = { suivre: 'Tu risques d’y laisser tes dernières jambes', laisser: 'Il va prendre de l’avance' };
const montee = () => {
  const q = D && !D.occupe ? m?.demande : null, ev = EVENEMENTS.rival, etat = (id: string) => (pris ? (pris === id ? 'parti pris' : 'tombe') : ''), texte = fil || (choisi ? '' : JAMBES[temps]);
  return html`<div class="voile ${temps === 'ines' || temps === 'fin' ? '' : 'la'}"></div><div class="direct ouv ${q ? 'choisit' : ''}"><header class="rang entre"><div class="panneau pile serre"><h3>Le mur du Bélier</h3><p class="doux">Kilomètre 4 sur 10 · +22 %</p></div>${passer_()}</header>
    ${q ? keyed(q.cle, html`<section class="decision question ${pris ? 'sort' : ''}"><div class="panneau"><h2>${ev.titre}</h2><p>${ev.texte}</p></div><div class="bibs trois-col" data-n="2" style="--n:2">${ev.choix.map((o, i) => html`<button class="bib ${etat(o.id)}" data-choix=${o.id} data-son="page" @click=${() => choisirA(o.id)}><u class="numero">${i + 1}</u><b>${o.id === 'suivre' ? 'Le suivre' : 'Garder ton allure'}</b><small>${RISQUES[o.id]}</small></button>`)}</div></section>`)
      : html`<div class="pied"><section class="fil" aria-live="polite">${texte ? keyed(texte, html`<p class=${choisi === 'suivre' ? 'mal' : ''}>${texte}</p>`) : nothing}</section></div>`}
    ${temps === 'ines' && t > 0.2 ? html`<p class="cri"><b>Inès</b>« ${PRENOM.toUpperCase()} ! »</p>` : nothing}${parole ? html`<p class="soustitre"><b>${parole.qui}</b>${parole.texte}</p>` : nothing}</div>`;
};

/* ---------- Les cartes : l'ouverture B, et l'ouverture A quand la 3D est coupée ---------- */
const commun = { gilet: '', accent: '#e9e7e1', casquette: false, chaussettes: '#2b3238' };
const BRUNO: Allures = { ...commun, femme: false, peau: '#e2ab86', tenue: '#8fa9c4', manches: '#8fa9c4', short: '#3a3f4a', pantalon: '#3a3f4a', chaussures: '#4a3a2e', cheveux: '#5a4634', coiffure: 'short02' };
const INES: Allures = { ...commun, femme: true, peau: '#dba27c', tenue: '#d6508b', short: '#53604a', pantalon: '#53604a', chaussures: '#e8543a', cheveux: '#2a1c14', coiffure: 'braid01' };
const RIVAL: Allures = { femme: false, peau: '#a86f48', coiffure: 'afro01', cheveux: '#1d1713', tenue: '#7a9a4c', gilet: '#22333b', short: '#20262c', accent: '#f0c93a', chaussures: '#e8543a', chaussettes: '#f7c81e', casquette: false, dossard: 118 };
interface Bouton { nom: string; detail?: string; vers: string; choix?: string }
interface Carte { pays: string; vue: Tableau['vue']; look: Allures | null; geste?: () => [Parameters<typeof gestuelle>[0], number]; voix?: string; titre: string; texte: () => string[]; boutons: Bouton[]; fond?: Record<string, number>; son?: string; liste?: boolean }
const dit = (id: string) => `« ${REPLIQUES[id].texte} »`;
const RUE = { village: 0.25, campagne: 0.25 }, SOIR = { soir: 0.35, grillons: 0.22 };
export const CARTES: Record<string, Carte> = {
  // B
  bureau: { pays: 'bureau', vue: 'buste', look: BRUNO, voix: 'vie.bruno', fond: RUE, titre: 'Bruno, au bureau', texte: () => [dit('vie.bruno'), '« Trente euros que tu ne finis pas. »'],
    boutons: [{ nom: '« Prépare tes trente euros. »', detail: 'Tout l’étage le saura', vers: 'pari', choix: 'fier' }, { nom: '« On verra. Je vais déjà m’entraîner. »', detail: 'Moins de panache, moins de pression', vers: 'pari', choix: 'prudent' }] },
  pari: { pays: 'bureau', vue: 'entier', look: BRUNO, geste: () => (choisi === 'fier' ? ['joie', 2.2] : ['hanches', 4]), fond: RUE, titre: 'Pari tenu', texte: () => (choisi === 'fier' ? ['Poignée de main. À onze heures, tout l’étage est au courant. À midi, la cantine aussi.', 'Impossible de reculer, maintenant.'] : ['Bruno attend la blague. Elle ne vient pas.', '« Ah. C’est pour de vrai, alors. » Il a l’air presque inquiet pour ses trente euros.']), boutons: [{ nom: 'Rentrer', vers: 'soir' }] },
  soir: { pays: 'soiree', vue: 'buste', look: INES, voix: 'vie.discussion', fond: SOIR, titre: 'Inès, le soir', texte: () => [dit('vie.discussion'), choisi === 'fier' ? 'Tu racontes le pari. Elle lève les yeux au ciel, puis elle sourit.' : 'Tu racontes le pari, et que tu n’as rien promis. Elle te regarde un moment.', '« Bon. Je viendrai. Au bord du chemin, avec une pancarte. Et je crierai ton prénom beaucoup trop fort. »'], boutons: [{ nom: '« Promis ? »', vers: 'liste' }] },
  liste: { pays: 'melezes', vue: 'entier', look: RIVAL, geste: () => ['hanches', 6], fond: { campagne: 0.3 }, son: 'page', liste: true, titre: 'La liste des inscrits', texte: () => ['Le 118 a une photo de profil : des chaussettes ananas, dans une montée, en souriant. Tu ne le connais pas encore. Il t’agace déjà un peu.'], boutons: [{ nom: 'Remplir la ligne 119', vers: '' }] },
  // A, sans 3D
  monte: { pays: 'melezes', vue: 'entier', look: null, titre: 'Le mur du Bélier, kilomètre 4', texte: () => [JAMBES.monte, 'Derrière toi, quelqu’un sifflote. Dans une côte. Le dossard 118 te double, en chaussettes ananas.'], boutons: [{ nom: 'Le suivre', detail: RISQUES.suivre, vers: 'apres', choix: 'suivre' }, { nom: 'Garder ton allure', detail: RISQUES.laisser, vers: 'apres', choix: 'laisser' }] },
  apres: { pays: 'melezes', vue: 'entier', look: null, titre: 'Trente mètres plus haut', texte: () => [choisi === 'suivre' ? 'Vingt pas à son rythme. Au vingt et unième, plus rien : les mains sur les genoux. Il siffle toujours, là-haut.' : 'Ton pas. Ton souffle. Il s’éloigne, puis l’écart ne bouge plus. Il a cessé de siffler.', `Et tout en haut, une voix : « ${PRENOM.toUpperCase()} ! » C’est Inès, avec une pancarte.`], boutons: [{ nom: 'Lever la tête', vers: 'noir' }] },
};
const INSCRITS: [number, string, string][] = [[115, 'Martine R.', 'Aucune, je descends'], [116, 'Un certain Joël', 'Celle du ravito'], [117, 'Aïcha B.', 'La dernière'], [118, '—', 'Toutes']];
function vers(b: Bouton) {
  if (b.choix) choisi = b.choix; chut(); clearTimeout(minuterie); if (!b.vers) return partir(); if (b.vers === 'noir') return retour(); cle = b.vers; const c = CARTES[cle];
  if (c.son) jouer(c.son); ambiance(c.fond ?? { campagne: 0.25, vent: 0.2 }, 1.2); jeu.dessiner(); if (c.voix) { apprendre(c.voix); attendre(0.9, () => { if (cle === b.vers) dire(c.voix!); }); } if (c.geste) attendre(0.5, () => gestuelle(...c.geste!())); window.scrollTo(0, 0);
}
const carte = (c: Carte) => html`<div class="ecran ouv"><div class="coin">${passer_()}</div><section class="volet"><article class="panneau histoire"><h2>${c.titre}</h2>${c.liste ? html`<table class="inscrits"><thead><tr><th>Dossard</th><th>Nom</th><th>Montée préférée</th></tr></thead><tbody>${INSCRITS.map(([n, q, x]) => html`<tr class=${n === 118 ? 'lui' : ''}><td class="chiffre">${n}</td><td>${q}</td><td>${x}</td></tr>`)}<tr class="toi"><td class="chiffre">119</td><td colspan="2">Ton nom ici</td></tr></tbody></table>` : nothing}${c.texte().map((x, i) => html`<p class=${i ? 'suite' : 'dit'}>${x}</p>`)}</article>
  ${c.boutons.length > 1 ? html`<div class="bibs un">${c.boutons.map((b, i) => html`<button class="bib couche choix-vie" data-choix=${b.choix ?? ''} @click=${() => vers(b)}><u class="numero">${i + 1}</u><b>${b.nom}${b.detail ? html`<small>${b.detail}</small>` : nothing}</b></button>`)}</div>` : html`<button class="btn or" data-suite style="justify-self:end" @click=${() => vers(c.boutons[0])}>${c.boutons[0].nom}</button>`}</section></div>`;

/* ---------- Le seuil : un clic, sans quoi le navigateur garde le son coupé ---------- */
const passer_ = () => html`<button class="btn petit-btn" data-passer @click=${partir}>Passer</button>`;
const SEUIL = { a: ['Kilomètre 4', 'Tu n’as plus de jambes. Il reste un mur.'], b: ['Un jeudi, au bureau', 'Tu viens de le dire à voix haute, devant la machine à café : tu vas courir dix kilomètres en montagne.'] };
const seuil = () => html`<div class="seuil"><div class="coin">${passer_()}</div><h1>${SEUIL[quel][0]}</h1><p>${SEUIL[quel][1]}</p>
  ${quel === 'a' && scene && veut && !prete ? html`<div class="jauge" role="progressbar" aria-label="Chargement"><i style="width:${Math.round(part * 100)}%"></i></div>` : html`<button class="btn or" data-suite @click=${() => { if (quel === 'b') vers({ nom: '', vers: 'bureau' }); else commencer(); }}>Commencer</button>`}<p class="doux petit">Avec le son, c’est mieux.</p></div>`;

export const ecranOuverture = () => html`${noir && !D ? nothing : cle === 'seuil' ? seuil() : cle === 'course' ? montee() : carte(CARTES[cle])}${noir ? html`<div class="noir" role="status"><p>${AVANT}</p></div>` : nothing}`;
export const cleOuverture = (): [string, number] => { const l = ['seuil', 'bureau', 'pari', 'soir', 'liste', 'monte', 'apres', 'course']; return [`ouverture:${cle}`, 0.5 + l.indexOf(cle) * 0.01]; };
export function tableauOuverture(): Tableau | null { if (scene || noir) return null; const c = CARTES[cle]; return c ? { pays: c.pays, vue: c.vue, look: c.look } : { pays: quel === 'b' ? 'bureau' : 'melezes', vue: 'entier', look: null }; }
/** Les touches : 1 et 2 pour choisir, Entrée pour continuer. */
export function toucheOuverture(ev: KeyboardEvent): void { if (noir || ev.target instanceof HTMLButtonElement && ev.key === 'Enter') return; const n = Number(ev.key) - 1, b = ev.key === 'Enter' ? document.querySelector<HTMLButtonElement>('[data-suite]') : document.querySelectorAll<HTMLButtonElement>('[data-choix]')[n]; b?.click(); }
