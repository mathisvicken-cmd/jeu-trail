import '../affichage/style.css';
import '@fontsource/barlow/latin-400.css'; import '@fontsource/barlow/latin-600.css'; import '@fontsource/barlow-condensed/latin-700.css'; import './temoins.css';
import { html, render } from 'lit-html';
import { REPLIQUES } from '../affichage/voix';
import { ESSAIS, NOTES } from './essais';

/** L'essai de voix : dix répliques, avant et après. Mathis écoute, coche, et copie son avis. */
const B = import.meta.env.BASE_URL, avis: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem('encore-un-col:voix') ?? '{}'); } catch { return {}; } })(), son = new Audio(); let joue = '', copie = '';
son.onended = () => { joue = ''; dessiner(); };
const ecouter = (u: string) => { if (joue === u) { son.pause(); joue = ''; } else { joue = u; son.src = u; void son.play().catch(() => { joue = ''; dessiner(); }); } dessiner(); };
const noter = (id: string, v: string) => { avis[id] = avis[id] === v ? '' : v; try { localStorage.setItem('encore-un-col:voix', JSON.stringify(avis)); } catch { /* pas de stockage : l'avis vit le temps de la visite */ } copie = ''; dessiner(); };
const CHOIX: [string, string][] = [['avant', 'Je préfère avant'], ['apres', 'Je préfère après'], ['aucune', 'Aucune des deux']];
const copier = async () => { const t = ['Essai de voix :', ...ESSAIS.map(e => `- ${REPLIQUES[e]?.qui ?? e} (${e}) : ${CHOIX.find(c => c[0] === avis[e])?.[1] ?? 'pas d’avis'}`)].join('\n'); try { await navigator.clipboard.writeText(t); copie = 'Copié. Colle-le dans la conversation.'; } catch { copie = t; } dessiner(); };
const bouton = (u: string, nom: string) => html`<button class="btn petit-btn ${joue === u ? 'or' : ''}" @click=${() => ecouter(u)}>${joue === u ? 'Arrêter' : nom}</button>`;
const TEXTES: [string, string, string][] = [
  ['Au calme', 'Assis, comme si tu parlais à un ami.', 'Bon. Allez. Mes jambes, mon souffle, et on verra bien.'],
  ['Pendant l’effort', 'Monte des escaliers deux minutes, puis parle tout de suite, sans reprendre ton souffle.', 'Oh, elle est raide… elle est raide, celle-là.'],
  ['À bout', 'Refais les escaliers. Laisse les silences. Ne joue pas : dis-le vraiment fatigué.', 'Non… Non, là… j’ai plus rien. Plus rien du tout.'],
  ['La joie', 'Debout, presque en criant. Recule le téléphone d’un mètre.', 'C’est l’arche… Oh, c’est l’arche ! Allez, allez, allez !'],
  ['Au téléphone (Noé)', 'Doucement, quelqu’un dort à côté.', 'Dis rien, j’ai tout entendu. T’as fini. Bon sang, t’as fini.'],
];
function dessiner() {
  render(html`<div class="temoins"><header><h1>Essai de voix</h1><p>Dix répliques, avant et après. Écoute au casque si tu peux, puis coche celle que tu préfères.</p></header>
    <ol class="lignes">${ESSAIS.map(id => html`<li class="panneau"><div class="dit"><b>${REPLIQUES[id]?.qui}</b><p>${REPLIQUES[id]?.texte}</p>${NOTES[id] ? html`<small>${NOTES[id]}</small>` : ''}</div>
      <div class="rang">${bouton(`${B}voix/${id}.mp3`, 'Avant')}${bouton(`${B}essai/${id}.mp3`, 'Après')}</div>
      <div class="rang choix" role="group" aria-label="Ton avis">${CHOIX.map(([k, n]) => html`<button class="puce ${avis[id] === k ? 'pris' : ''}" aria-pressed=${avis[id] === k} @click=${() => noter(id, k)}>${n}</button>`)}</div></li>`)}</ol>
    <p class="rang"><button class="btn or" @click=${copier}>Copier mon avis</button><span role="status" style="white-space:pre-wrap">${copie}</span></p>
    <section class="panneau pile"><h2>Si ce n’est pas assez bon : de vraies voix au téléphone</h2>
      <p>Une vraie voix essoufflée reste meilleure que toutes les voix fabriquées. Dix minutes par personne suffisent. Demande à chacun son accord : le jeu est public.</p>
      <ol><li>Une petite pièce avec des rideaux ou un lit, fenêtres fermées. Pas la salle de bains.</li><li>L’application Dictaphone du téléphone, posé à vingt centimètres de la bouche, un peu de côté.</li><li>Un fichier par réplique, trois essais à la suite, deux secondes de silence avant et après.</li><li>Trente secondes de souffle seul après les escaliers : c’est très utile.</li><li>Envoie-moi les fichiers ici, avec le prénom du personnage dans le nom.</li></ol>
      <table><thead><tr><th>Moment</th><th>Comment le jouer</th><th>Texte</th></tr></thead><tbody>${TEXTES.map(t => html`<tr><th>${t[0]}</th><td>${t[1]}</td><td>« ${t[2]} »</td></tr>`)}</tbody></table></section></div>`, document.getElementById('app')!);
}
dessiner();
