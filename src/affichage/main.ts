import '@fontsource/barlow/latin-400.css'; import '@fontsource/barlow/latin-500.css'; import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css'; import '@fontsource/barlow-condensed/latin-700.css';
import './style.css';
import { html, nothing, render } from 'lit-html';
import { PASSES, TEMPERAMENTS } from '../donnees/competences';
import { analyser } from '../simulation/bilan';
import { encaisserCourse, nouvelleCarriere } from '../simulation/carriere';
import type { MoteurCourse } from '../simulation/course';
import type { TemperamentId } from '../simulation/types';
import { ecranBilan } from './bilan';
import { arreter, ecranCourse, enCours, lancer, touche } from './course';
import { decor, portrait } from './dessins';
import { aller, jeu, maj } from './jeu';
import { ecranCompteRendu, ecranMateriel, ecranOrientation, ecranSemaine } from './preparation';
import { QUALITES, reglages, retenir } from './reglages';
import { exporter, importer } from './sauvegarde';

const TENUES = ['#e4572e', '#2a9d8f', '#f2b632', '#5b6ee1', '#d6508b'], PEAUX = ['#f3cba8', '#dca37a', '#a86f48', '#6b4430'], COIFFURES = ['court', 'long', 'boucle', 'casquette'], NOMS = ['Court', 'Long', 'Bouclé', 'Casquette'];
const neuf = { prenom: '', tenue: TENUES[0], peau: PEAUX[1], coiffure: 'court', femme: false, temperament: '' as TemperamentId | '', passe: '' };

function finDeCourse(m: MoteurCourse) {
  const p = jeu.partie!, k = p.carriere, r = m.resultat();
  const bilan = analyser(m.e, r, { depart: k.depart, orientation: k.orientation!, journal: k.journal });
  encaisserCourse(k, r); p.fin = { resultat: r, bilan }; p.course = null;
  maj(); window.scrollTo(0, 0);
}
const continuer = () => { aller('jeu'); if (jeu.partie?.carriere.phase === 'course') lancer(finDeCourse); };

/** La 3D ne se charge que si on la demande. */
const voir3d = async () => { const c = jeu.partie?.carriere.coureur ?? neuf; const { ouvrirEssai } = await import('../rendu3d/essai'); ouvrirEssai({ tenue: c.tenue, peau: c.peau, coiffure: c.coiffure, femme: c.femme }, () => jeu.dessiner()); };
const menu = () => html`<div class="menu"><h1>Encore<br>un col</h1><p class="accroche">Tu n’es pas ses jambes. Tu es sa tête.</p>
  ${jeu.partie ? html`<button class="btn or" @click=${continuer}>Continuer avec ${jeu.partie.carriere.coureur.prenom}</button>` : nothing}
  <button class="btn ${jeu.partie ? '' : 'or'}" @click=${() => aller('creation')}>Nouvelle carrière</button><button class="btn" @click=${() => aller('options')}>Options</button><button class="btn" @click=${() => aller('credits')}>Crédits</button></div>`;

const creation = () => {
  const pret = neuf.prenom.trim() && neuf.temperament && neuf.passe, red = () => jeu.dessiner();
  const rond = (l: string[], cle: 'tenue' | 'peau', n: string) => html`<div><p class="doux">${n}</p><div class="rang">${l.map((c, i) => html`<button class="pastille ${neuf[cle] === c ? 'pris' : ''}" style="background:${c}" aria-label="${n} ${i + 1}" aria-pressed=${neuf[cle] === c} @click=${() => { neuf[cle] = c; red(); }}></button>`)}</div></div>`;
  return html`<div class="page"><section class="panneau pile"><h2>Qui prend le départ ?</h2><div class="preparation creation">
    <div class="pile">${portrait(neuf)}<div><p class="doux">Silhouette</p><div class="choix">${[['Homme', false], ['Femme', true]].map(([n, f]) => html`<button class=${neuf.femme === f ? 'pris' : ''} aria-pressed=${neuf.femme === f} @click=${() => { neuf.femme = f as boolean; if (f && neuf.coiffure === 'court') neuf.coiffure = 'long'; red(); }}>${n}</button>`)}</div></div>${rond(TENUES, 'tenue', 'Tenue')}${rond(PEAUX, 'peau', 'Peau')}<div><p class="doux">Cheveux</p><div class="choix">${COIFFURES.map((c, i) => html`<button class=${neuf.coiffure === c ? 'pris' : ''} aria-pressed=${neuf.coiffure === c} @click=${() => { neuf.coiffure = c; red(); }}>${NOMS[i]}</button>`)}</div></div></div>
    <div class="pile"><label>Prénom<input type="text" maxlength="16" autocomplete="off" .value=${neuf.prenom} @input=${(e: Event) => { neuf.prenom = (e.target as HTMLInputElement).value; red(); }}></label>
      <h3>Sa vie d’avant le trail</h3><div class="cartes cinq">${PASSES.map(p => html`<button class="carte ${neuf.passe === p.id ? 'pris' : ''}" aria-pressed=${neuf.passe === p.id} @click=${() => { neuf.passe = p.id; red(); }}><b>${p.nom}</b><span class="petit doux">${p.detail}</span><span class="petit bien">${p.plus}</span><span class="petit mal">${p.moins}</span><span class="petit doux">${p.vie.argent} € en poche</span></button>`)}</div>
      <div><h3>Son tempérament</h3><p class="doux petit">Il décide de ce qui l’use et de ce qui le relance en course.</p></div><div class="cartes">${Object.values(TEMPERAMENTS).map(t => html`<button class="carte ${neuf.temperament === t.id ? 'pris' : ''}" aria-pressed=${neuf.temperament === t.id} @click=${() => { neuf.temperament = t.id; red(); }}><b>${t.nom}</b><span class="petit bien">${t.force}</span><span class="petit mal">${t.faille}</span></button>`)}</div>
      ${jeu.partie ? html`<p class="mal">Commencer efface la carrière de ${jeu.partie.carriere.coureur.prenom}. Tu peux l’exporter avant, dans les options.</p>` : nothing}
      <div class="rang"><button class="btn or" ?disabled=${!pret} @click=${() => { jeu.partie = { carriere: nouvelleCarriere({ ...neuf, prenom: neuf.prenom.trim(), temperament: neuf.temperament as TemperamentId, graine: (Math.random() * 2 ** 31) | 0 }), course: null, fin: null }; jeu.ecran = 'jeu'; maj(); window.scrollTo(0, 0); }}>Commencer la saison</button><button class="lien" @click=${() => aller('menu')}>Retour</button></div></div></div></section></div>`;
};
const options = () => html`<div class="page" style="max-width:760px"><section class="panneau pile"><h2>Options</h2><p>Ta partie s’enregistre toute seule dans ce navigateur. Exporte-la pour la garder ou la reprendre ailleurs.</p>
  <div class="rang"><button class="btn" ?disabled=${!jeu.partie} @click=${() => exporter(jeu.partie!)}>Exporter la partie</button><button class="btn" @click=${() => document.getElementById('fichier')!.click()}>Importer une partie</button><input id="fichier" type="file" accept="application/json" hidden @change=${async (e: Event) => { const i = e.target as HTMLInputElement, f = i.files?.[0]; if (!f) return; const p = await importer(f); i.value = ''; if (p) { jeu.partie = p; jeu.avis = `Partie de ${p.carriere.coureur.prenom} importée.`; } else jeu.avis = 'Ce fichier n’est pas une partie d’Encore un col. Choisis un fichier exporté depuis cet écran.'; maj(); }}></div>
  <h3>Affichage de la course</h3><div class="choix">${QUALITES.map(q => html`<button class=${reglages.q === q.id ? 'pris' : ''} aria-pressed=${reglages.q === q.id} @click=${() => { reglages.q = q.id; retenir(); jeu.dessiner(); }}>${q.nom}</button>`)}</div><p class="doux petit">Si l’image saccade, choisis « Légère ». « Sans 3D » garde la course sur la carte.</p>
  <label class="rang"><input type="checkbox" .checked=${reglages.ips} @change=${(e: Event) => { reglages.ips = (e.target as HTMLInputElement).checked; retenir(); }}>Afficher les images par seconde</label><button class="btn" style="justify-self:start" @click=${voir3d}>Se promener en 3D</button>
  ${jeu.avis ? html`<p role="status"><b>${jeu.avis}</b></p>` : nothing}<button class="lien" style="justify-self:start" @click=${() => aller('menu')}>Retour au menu</button></section></div>`;
const credits = () => html`<div class="page" style="max-width:760px"><section class="panneau pile"><h2>Crédits</h2><p><b>Ce jeu n’est pas un conseil médical ni un plan d’entraînement.</b> Ses chiffres sont simplifiés pour le jeu. Pour courir pour de vrai, demande à quelqu’un dont c’est le métier.</p>
  <p>Courses, marques et personnages sont inventés.</p><p>Coût de l’effort selon la pente : Minetti et coll., Journal of Applied Physiology, 2002. Police Barlow : The Barlow Project Authors, licence OFL 1.1. 3D : Three.js (licence MIT), corps et vêtements MakeHuman (CC0), sols, plantes et rochers Poly Haven (CC0).</p><button class="lien" style="justify-self:start" @click=${() => aller('menu')}>Retour au menu</button></section></div>`;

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
const app = document.getElementById('app')!;
jeu.dessiner = () => {
  if (jeu.ecran !== 'jeu' && enCours()) arreter();
  render({ menu, creation, options, credits, jeu: ecranJeu }[jeu.ecran](), app);
};
render(decor(), document.getElementById('decor')!);
addEventListener('keydown', touche);
jeu.dessiner();
