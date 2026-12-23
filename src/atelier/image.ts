import '../affichage/style.css';
import '@fontsource/barlow/latin-400.css'; import '@fontsource/barlow/latin-600.css'; import '@fontsource/barlow-condensed/latin-700.css'; import './temoins.css';
import { html, render } from 'lit-html';
import { STYLES, type Style } from '../affichage/reglages';

/** L'image témoin : le même instant dans la forêt des Mélèzes, avec les trois rendus, et la comparaison des visages. */
const B = import.meta.env.BASE_URL, MOTS: Record<Style, string> = { gouache: 'Film d’aventure animé. Matières peintes, ombres douces, trait à peine visible.', encre: 'Le même dessin, plus graphique. Deux tons nets et un trait marqué.', actuel: 'Le rendu d’avant, plus proche de la photo.' };
let gauche: Style = 'actuel', droite: Style = 'gouache', vue: 'face' | 'dos' = 'face', part = 50;
const src = (s: Style) => `${B}temoins/${s}-${vue}.webp`, nom = (s: Style) => STYLES.find(x => x.id === s)!.nom;
const choix = (pris: Style, f: (s: Style) => void, titre: string) => html`<div class="rang" role="group" aria-label=${titre}><span>${titre}</span>${STYLES.map(s => html`<button class="puce ${pris === s.id ? 'pris' : ''}" aria-pressed=${pris === s.id} @click=${() => { f(s.id); dessiner(); }}>${s.nom}</button>`)}</div>`;
function dessiner() {
  render(html`<div class="temoins"><header><h1>L’image témoin</h1><p>Le même coureur, au même endroit de la forêt des Mélèzes. Glisse la barre pour comparer.</p></header>
    <div class="rang entre">${choix(gauche, s => { gauche = s; }, 'À gauche')}<div class="rang">${(['face', 'dos'] as const).map(v => html`<button class="puce ${vue === v ? 'pris' : ''}" aria-pressed=${vue === v} @click=${() => { vue = v; dessiner(); }}>${v === 'face' ? 'De face' : 'De dos'}</button>`)}</div>${choix(droite, s => { droite = s; }, 'À droite')}</div>
    <figure class="compare" style="--part:${part}%"><img src=${src(droite)} alt="Rendu ${nom(droite)}" width="1600" height="900" /><img class="dessus" src=${src(gauche)} alt="Rendu ${nom(gauche)}" width="1600" height="900" /><i></i><input type="range" min="0" max="100" .value=${String(part)} aria-label="Barre de comparaison" @input=${(e: Event) => { part = +(e.target as HTMLInputElement).value; dessiner(); }} /></figure>
    <ul class="styles">${STYLES.map(s => html`<li class="panneau"><h3>${s.nom}</h3><p>${MOTS[s.id]}</p><a class="btn petit-btn" href="${B}index.html?style=${s.id}">Jouer avec ce rendu</a></li>`)}</ul>
    <section class="panneau pile"><h2>Les visages</h2><p>De gauche à droite : neutre, yeux fermés, sourire, effort, vide, surprise. Les deux premières lignes sont nos coureurs, les deux suivantes le meilleur modèle libre trouvé (Rocketbox).</p><img src="${B}temoins/visages.webp" alt="Planche de six expressions pour quatre modèles" loading="lazy" />
      <p>Mon avis : garder nos personnages. Leur visage sait maintenant cligner, sourire et grimacer, et tous les vêtements et les gestes marchent déjà. Rocketbox a un visage un peu plus fin, mais des vêtements figés : il faudrait refaire la tenue, les sacs et les gestes.</p></section></div>`, document.getElementById('app')!);
}
dessiner();
