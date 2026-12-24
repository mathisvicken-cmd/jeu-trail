import { classement, ecartRival } from '../simulation/rival';
import '@fontsource/barlow/latin-400.css'; import '@fontsource/barlow/latin-500.css'; import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css'; import '@fontsource/barlow-condensed/latin-700.css'; import '@fontsource/barlow-condensed/latin-700-italic.css';
import './style.css';
import { html, nothing, render } from 'lit-html';
import { PASSES, TEMPERAMENTS } from '../donnees/competences';
import { COURSES } from '../donnees/courses';
import { analyser } from '../simulation/bilan';
import { encaisserCourse, nouvelleCarriere, partieLibre } from '../simulation/carriere';
import type { MoteurCourse } from '../simulation/course';
import { longueurTotale } from '../simulation/course';
import type { TemperamentId } from '../simulation/types';
import { ambianceEcran } from './ambiance';
import { ecranBilan } from './bilan';
import { arreter, ecranCourse, enCours, lancer, touche } from './course';
import { profil } from './dessins';
import { icone } from './icones';
import { aller, garder, jeu, maj } from './jeu';
import { dejaVu, ecranPrologue, ouvrirPrologue, tableauPrologue, touchePrologue } from './prologue';
import { cleOuverture, ecranOuverture, ouvrir, tableauOuverture, toucheOuverture } from './ouverture';
import { eclats, passer } from './passages';
import { ecranCompteRendu, ecranMateriel, ecranOrientation, ecranSemaine, toucher, vueDuSac } from './preparation';
import { QUALITES, reglages, retenir } from './reglages';
import { exporter, importer } from './sauvegarde';
import { brancher, ouverture, volume } from './sons';
import { parole } from './voix';
import { equipementDe, habiller } from './tenue';
import { chezSoi, lieuDe } from './lieux';
import { gestuelle, installer, montrer, parlant, cliquer, type Tableau } from './toile';

const TENUES = ['#e4572e', '#2a9d8f', '#f2b632', '#5b6ee1', '#d6508b', '#3d4a52'], PEAUX = ['#f3cba8', '#dca37a', '#a86f48', '#6b4430'], CHEVEUX = ['#46301f', '#1d1713', '#8a5530', '#c79a5a', '#a33d22', '#b9b4ab'];
const COUPES = { homme: [['court', 'Courts'], ['long', 'Mi-longs'], ['boucle', 'Bouclés']], femme: [['court', 'Carré'], ['queue', 'Queue'], ['long', 'Tresse'], ['boucle', 'Bouclés']] } as const;
const PRENOMS = ['Camille', 'Sacha', 'Noa', 'Lou', 'Alix', 'Charlie', 'Eden', 'Andrea', 'Maé', 'Robin', 'Yaël', 'Marlow'], de = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const neuf = { prenom: '', tenue: TENUES[0], peau: PEAUX[1], coiffure: 'court', cheveux: CHEVEUX[0], femme: Math.random() < 0.5, temperament: '' as TemperamentId | '', passe: '', visage: 'net', barbe: false };
const VISAGES = [['net', 'Net'], ['anguleux', 'Anguleux'], ['rond', 'Rond'], ['long', 'Long'], ['taches', 'Taches']] as const;
let pres = false, etape = 0, choisie = 'calanques';

function finDeCourse(m: MoteurCourse) {
  const p = jeu.partie!, k = p.carriere, r = m.resultat();
  const bilan = analyser(m.e, r, k.libre ? undefined : { depart: k.depart, orientation: k.orientation!, journal: k.journal });
  encaisserCourse(k, r); p.fin = { resultat: r, bilan, duel: r.fini ? ecartRival(m) : null, classement: r.fini ? classement(m, k.coureur.prenom, r.temps, m.total) : undefined }; p.course = null;
  maj(); window.scrollTo(0, 0);
}
const continuer = () => { aller('jeu'); if (jeu.partie?.carriere.phase === 'course') lancer(finDeCourse); };

/** La promenade en 3D ne se charge que si on la demande. */
const voir3d = async () => { const c = jeu.partie?.carriere.coureur ?? neuf; montrer(null); const { ouvrirEssai } = await import('../rendu3d/essai'); ouvrirEssai({ tenue: c.tenue, peau: c.peau, coiffure: c.coiffure, femme: c.femme }, () => jeu.dessiner()); };
const prologue = () => { montrer(null); ouvrirPrologue(neuf, () => { etape = 0; aller('creation'); }); };
const menu = () => html`<div class="menu"><h1><span>Encore</span><span>un col</span></h1><p class="accroche">Tu n’es pas ses jambes. Tu es sa tête.</p><nav>
  ${jeu.partie ? html`<button class="btn or" @click=${continuer}>Continuer avec ${jeu.partie.carriere.coureur.prenom}</button>` : nothing}
  <button class="btn ${jeu.partie ? '' : 'or'}" @click=${() => { if (dejaVu()) { etape = 0; aller('creation'); } else prologue(); }}>Nouvelle carrière</button><button class="btn" @click=${() => aller('libre')}>Course libre</button>
  <div class="rang"><button class="btn petit-btn" @click=${() => aller('options')}>${icone('reglages')}Réglages</button><button class="btn petit-btn" @click=${() => aller('credits')}>Crédits</button><button class="btn petit-btn rond" aria-label=${reglages.son ? 'Couper le son' : 'Remettre le son'} @click=${() => { volume(reglages.son ? 0 : 0.8); retenir(); jeu.dessiner(); }}>${icone(reglages.son ? 'volume' : 'muet')}</button></div></nav></div>`;

/* ---------- Choisir son coureur : trois gestes, il est là, en vrai. ---------- */
const ETAPES = ['Allure', 'Passé', 'Caractère'];
const creation = () => {
  const red = () => jeu.dessiner(), pret = [true, !!neuf.passe, !!neuf.temperament][etape], coupes = COUPES[neuf.femme ? 'femme' : 'homme'];
  const rond = (l: string[], cle: 'tenue' | 'peau' | 'cheveux', n: string) => html`<div class="champ"><span>${n}</span><div class="rang">${l.map((c, i) => html`<button class="pastille ${neuf[cle] === c ? 'pris' : ''}" style="--c:${c}" aria-label="${n} ${i + 1}" aria-pressed=${neuf[cle] === c} @click=${() => { neuf[cle] = c; pres = cle !== 'tenue'; red(); }}></button>`)}</div></div>`;
  const signes = (b: string[], m: string[]) => html`<span class="signes">${b.map(x => html`<i class="plus">${x}</i>`)}${m.map(x => html`<i class="moins">${x}</i>`)}</span>`;
  const partir = () => { if (etape < 2) { etape++; gestuelle(etape === 1 ? 'scruter' : 'hanches'); red(); return; } gestuelle('joie', 2); jeu.partie = { carriere: nouvelleCarriere({ ...neuf, prenom: neuf.prenom.trim() || de(PRENOMS), temperament: neuf.temperament as TemperamentId, graine: (Math.random() * 2 ** 31) | 0 }), course: null, fin: null }; jeu.ecran = 'jeu'; maj(); window.scrollTo(0, 0); };
  return html`<div class="ecran"><section class="volet"><ol class="etapes">${ETAPES.map((n, i) => html`<li class=${i === etape ? 'ici' : i < etape ? 'fait' : ''}><button ?disabled=${i > etape && !(i === 1 || neuf.passe)} @click=${() => { etape = i; red(); }}><b>${i + 1}</b>${n}</button></li>`)}</ol>
    ${etape === 0 ? html`<h2>Qui prend le départ ?</h2><div class="panneau pile large">
        <div class="champ"><label for="prenom">Prénom</label><div class="rang"><input id="prenom" type="text" maxlength="16" autocomplete="off" placeholder="Au hasard" .value=${neuf.prenom} @input=${(e: Event) => { neuf.prenom = (e.target as HTMLInputElement).value; }}><button class="btn petit-btn rond" aria-label="Un prénom au hasard" @click=${() => { neuf.prenom = de(PRENOMS.filter(x => x !== neuf.prenom)); red(); }}>${icone('de')}</button></div></div>
        <div class="champ"><span>Silhouette</span><div class="bascule">${([['Homme', false], ['Femme', true]] as const).map(([n, f]) => html`<button class=${neuf.femme === f ? 'pris' : ''} aria-pressed=${neuf.femme === f} @click=${() => { neuf.femme = f; pres = false; if (!COUPES[f ? 'femme' : 'homme'].some(c => c[0] === neuf.coiffure)) neuf.coiffure = 'court'; red(); }}>${n}</button>`)}</div></div>
        <div class="champ"><span>Coupe</span><div class="bascule">${coupes.map(([id, n]) => html`<button class=${neuf.coiffure === id ? 'pris' : ''} aria-pressed=${neuf.coiffure === id} @click=${() => { neuf.coiffure = id; pres = true; red(); }}>${n}</button>`)}</div></div>
        <div class="champ"><span>Visage</span><div class="rang"><div class="bascule">${VISAGES.map(([id, n]) => html`<button data-visage=${id} class=${neuf.visage === id ? 'pris' : ''} aria-pressed=${neuf.visage === id} @click=${() => { neuf.visage = id; pres = true; red(); }}>${n}</button>`)}</div>${neuf.femme ? '' : html`<div class="bascule"><button data-barbe class=${neuf.barbe ? 'pris' : ''} aria-pressed=${neuf.barbe} @click=${() => { neuf.barbe = !neuf.barbe; pres = true; red(); }}>Barbe</button></div>`}</div></div>
        ${rond(CHEVEUX, 'cheveux', 'Cheveux')}${rond(PEAUX, 'peau', 'Peau')}${rond(TENUES, 'tenue', 'Maillot')}</div>`
      : etape === 1 ? html`<h2>Avant le trail, c’était…</h2><div class="bibs un">${PASSES.map(p => html`<button class="bib couche ${neuf.passe === p.id ? 'pris' : ''}" data-passe=${p.id} aria-pressed=${neuf.passe === p.id} @click=${() => { neuf.passe = p.id; gestuelle(p.id === 'foot' ? 'etirer' : p.id === 'rando' ? 'scruter' : 'hanches'); red(); }}>${icone(p.id)}<b>${p.court}</b>${signes(p.bons, p.faibles)}</button>`)}</div>`
      : html`<h2>Et dans la tête ?</h2><div class="bibs un">${Object.values(TEMPERAMENTS).map(t => html`<button class="bib couche ${neuf.temperament === t.id ? 'pris' : ''}" data-temperament=${t.id} aria-pressed=${neuf.temperament === t.id} @click=${() => { neuf.temperament = t.id; gestuelle(t.id === 'solaire' ? 'joie' : t.id === 'fonceur' ? 'court' : t.id === 'solitaire' ? 'scruter' : 'hanches', 2.4); red(); }}>${icone(t.id)}<b>${t.nom}</b>${signes([t.court[0]], [t.court[1]])}</button>`)}</div>`}
    ${jeu.carriere && etape === 2 ? html`<p class="avertit">La carrière de ${jeu.carriere.carriere.coureur.prenom} sera effacée. Tu peux l’exporter avant, dans les réglages.</p>` : nothing}
    <div class="rang entre"><button class="btn" @click=${() => { if (etape) { etape--; red(); } else aller('menu'); }}>${icone('retour')}Retour</button><button class="btn or" data-suite ?disabled=${!pret} @click=${partir}>${etape < 2 ? 'Suite' : 'Commencer'}</button></div></section></div>`;
};

/* ---------- Course libre : un coureur déjà prêt, un pays au choix. ---------- */
const DESCRIPTIF: Record<string, string> = { melezes: 'Forêt et crête', calanques: 'Falaises et mer', volcan: 'Jungle et lave', blanche: 'Neige et lac gelé' };
const libre = () => { const c = COURSES[choisie]; return html`<div class="ecran"><section class="volet"><h2>Où est-ce qu’on court ?</h2>
  <div class="pays">${Object.values(COURSES).map(x => html`<button class="vignette ${x.id === choisie ? 'pris' : ''}" data-course=${x.id} aria-pressed=${x.id === choisie} @click=${() => { choisie = x.id; jeu.dessiner(); }}><img src="./fonds/${x.id}.webp" alt=""><b>${x.nom}</b><span>${DESCRIPTIF[x.id]}</span></button>`)}</div>
  <div class="panneau pile">${profil(c, { hauteur: 130 })}<div class="rang entre"><p><b>${(longueurTotale(c) / 1000).toFixed(1).replace('.', ',')} km</b> · ${c.sections.reduce((a, s) => a + Math.max(0, s.denivele), 0)} m de montée</p><p class="doux">Coureur déjà entraîné, 260 € pour s’équiper</p></div></div>
  <div class="rang entre"><button class="btn" @click=${() => aller('menu')}>${icone('retour')}Retour</button><button class="btn or" data-suite @click=${() => { const k = jeu.carriere?.carriere.coureur; jeu.libre = { carriere: partieLibre(choisie, { ...neuf, ...(k ? { tenue: k.tenue, peau: k.peau, coiffure: k.coiffure, femme: k.femme, cheveux: k.cheveux ?? neuf.cheveux, prenom: k.prenom, temperament: k.temperament } : {}), prenom: k?.prenom ?? (neuf.prenom.trim() || de(PRENOMS)), temperament: k?.temperament ?? (neuf.temperament || 'solaire'), graine: (Math.random() * 2 ** 31) | 0 }), course: null, fin: null }; jeu.ecran = 'jeu'; jeu.dessiner(); window.scrollTo(0, 0); }}>Préparer le sac</button></div></section></div>`; };

const options = () => html`<div class="ecran"><section class="volet"><h2>Réglages</h2><div class="panneau pile large">
  <div class="champ"><label for="son">Son</label><input id="son" type="range" min="0" max="1" step="0.05" .value=${String(reglages.son)} @input=${(e: Event) => { volume(+(e.target as HTMLInputElement).value); retenir(); }}></div>
  <label class="case"><input type="checkbox" .checked=${reglages.voix} @change=${(e: Event) => { reglages.voix = (e.target as HTMLInputElement).checked; retenir(); }}>Les personnages parlent</label>
  <div class="champ"><span>Image</span><div class="bascule">${QUALITES.map(q => html`<button class=${reglages.q === q.id ? 'pris' : ''} aria-pressed=${reglages.q === q.id} @click=${() => { reglages.q = q.id; retenir(); jeu.dessiner(); }}>${q.nom}</button>`)}</div></div><p class="doux petit">L’image saccade ? Choisis « Légère ». « Sans 3D » joue la course sur la carte.</p>
  <label class="case"><input type="checkbox" .checked=${reglages.ips} @change=${(e: Event) => { reglages.ips = (e.target as HTMLInputElement).checked; retenir(); }}>Afficher les images par seconde</label>
  <div class="champ"><span>Ta partie</span><div class="rang"><button class="btn petit-btn" ?disabled=${!jeu.carriere} @click=${() => exporter(jeu.carriere!)}>Exporter</button><button class="btn petit-btn" @click=${() => document.getElementById('fichier')!.click()}>Importer</button><input id="fichier" type="file" accept="application/json" hidden @change=${async (e: Event) => { const i = e.target as HTMLInputElement, f = i.files?.[0]; if (!f) return; const p = await importer(f); i.value = ''; if (p) { jeu.partie = p; jeu.avis = `Partie de ${p.carriere.coureur.prenom} importée.`; } else jeu.avis = 'Ce fichier n’est pas une partie d’Encore un col. Choisis un fichier exporté depuis cet écran.'; maj(); }}></div></div><p class="doux petit">Elle s’enregistre toute seule dans ce navigateur.</p>
  ${jeu.avis ? html`<p role="status"><b>${jeu.avis}</b></p>` : nothing}</div><div class="rang entre"><button class="btn" @click=${() => aller('menu')}>${icone('retour')}Menu</button><div class="rang"><button class="btn" @click=${prologue}>Revoir le début</button><button class="btn" @click=${voir3d}>Se promener en 3D</button></div></div></section></div>`;
const credits = () => html`<div class="ecran"><section class="volet"><h2>Crédits</h2><div class="panneau pile large"><p><b>Ce jeu n’est pas un conseil médical ni un plan d’entraînement.</b> Ses chiffres sont simplifiés. Pour courir pour de vrai, demande à quelqu’un dont c’est le métier.</p>
  <p>Courses, marques et personnages sont inventés.</p><p>Sons : Joseph Sardin, BigSoundBank.com (CC0). Musiques : Loyalty Freak Music, OwlishMedia, nene et Kistol, via OpenGameArt (CC0). Corps et vêtements : MakeHuman (CC0). Animaux : Quaternius (CC0). Sols, plantes, rochers et objets : Poly Haven (CC0). Mouvements : mocap.cs.cmu.edu (base créée avec le soutien de la NSF, EIA-0196217) et 100STYLE de Mason, Starke et Komura (CC BY 4.0), adaptés. Voix : fabriquées par ordinateur avec Qwen3-TTS (Apache 2.0). Police Barlow : The Barlow Project Authors (OFL 1.1). 3D : Three.js (MIT). Coût de l’effort selon la pente : Minetti et coll., Journal of Applied Physiology, 2002.</p></div><button class="btn" style="justify-self:start" @click=${() => aller('menu')}>${icone('retour')}Menu</button></section></div>`;

const ecranJeu = () => {
  const k = jeu.partie?.carriere;
  if (!k) return menu();
  if (k.phase === 'orientation') return ecranOrientation(k);
  if (k.phase === 'semaine') return ecranSemaine(k);
  if (k.phase === 'compte-rendu') return ecranCompteRendu(k);
  if (k.phase === 'materiel') return ecranMateriel(k, () => { k.phase = 'course'; maj(); lancer(finDeCourse); window.scrollTo(0, 0); });
  if (k.phase === 'course') return ecranCourse();
  return ecranBilan(k);
};
/** L'image derrière l'écran, et le coureur qu'on y voit. */
function tableau(): Tableau | null {
  const k = jeu.partie?.carriere, e = jeu.ecran; if (e === 'ouverture') return tableauOuverture(); if (e === 'prologue') return tableauPrologue(); if (e === 'jeu' && k) {
    const pays = k.courseId, nu = { ...k.sac, objets: [] as string[] }; if (k.phase === 'course') return document.body.classList.contains('en3d') ? null : { pays, vue: 'entier', look: null };
    if (k.phase === 'materiel') return { pays, vue: vueDuSac(), look: habiller(k.coureur, k.sac), eq: equipementDe(k.coureur.objets, k.sac), ...lieuDe(k) };
    if (k.phase === 'bilan' || k.phase === 'reussite') return { pays, vue: 'entier', look: null }; return { pays, vue: k.phase === 'orientation' ? 'entier' : 'loin', look: chezSoi(k, habiller(k.coureur, nu)), ...lieuDe(k) };
  }
  if (e === 'creation') return { pays: 'melezes', vue: etape === 0 ? (pres ? 'visage' : 'entier') : etape === 1 ? 'entier' : 'buste', look: habiller(neuf) }; const c = k?.coureur ?? neuf;
  return { pays: e === 'libre' ? choisie : k?.courseId ?? 'melezes', vue: e === 'menu' ? 'menu' : 'entier', miroir: e === 'menu', look: habiller(c) };
}
const RANGS = { menu: 0, prologue: 0, ouverture: 0, options: 1, credits: 1, creation: 1, libre: 1, jeu: 10 }, PHASES = ['orientation', 'semaine', 'compte-rendu', 'materiel', 'course', 'bilan', 'reussite'];
const app = document.getElementById('app')!;
jeu.dessiner = () => {
  if (jeu.ecran !== 'jeu' && enCours()) { arreter(); garder(); } const k = jeu.partie?.carriere, e = jeu.ecran, ph = e === 'jeu' && k ? PHASES.indexOf(k.phase) : 0;
  const peindre = () => { montrer(tableau()); render({ menu, prologue: ecranPrologue, ouverture: ecranOuverture, creation, libre, options, credits, jeu: ecranJeu }[jeu.ecran](), app); };
  if (enCours()) return peindre(); if (e === 'prologue') return passer('prologue', 0.4, peindre); if (e === 'ouverture') return passer(...cleOuverture(), peindre); ambianceEcran(e, k?.phase);
  passer(e === 'creation' ? `creation${etape}` : e === 'jeu' && k ? `jeu:${k.phase}:${k.semaine}:${k.tentative}` : e, RANGS[e] + (e === 'creation' ? etape * 0.1 : e === 'jeu' && k ? (k.tentative * 100 + k.semaine * 2 + ph) * 0.01 + (ph > 2 ? 1 : 0) : 0), peindre);
};
installer(); cliquer(id => { if (jeu.partie?.carriere.phase === 'materiel') toucher(id); }); parlant(() => (parole?.id.startsWith('vie.') ? ouverture() * 0.72 : 0)); eclats(); brancher();
addEventListener('keyup', e => { if (jeu.ecran === 'prologue') touchePrologue(e, false); });
addEventListener('keydown', e => { if (jeu.ecran === 'prologue') touchePrologue(e); else if (jeu.ecran === 'ouverture') toucheOuverture(e); else touche(e); });
// Deux débuts à comparer : ?debut=a et ?debut=b. Sans paramètre, le jeu s'ouvre sur son menu.
const debut = new URLSearchParams(location.search).get('debut')?.toLowerCase();
if (debut === 'a' || debut === 'b') ouvrir(debut, neuf, () => { etape = 0; aller('creation'); }); else jeu.dessiner();
