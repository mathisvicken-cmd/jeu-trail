import { tableau } from './course';
import { html, nothing, svg } from 'lit-html';
import { COMPETENCES } from '../donnees/competences';
import { NOM_CAUSE } from '../donnees/evenementsCourse';
import { courseDe, repartir, type Carriere } from '../simulation/carriere';
import type { Ligne } from '../simulation/bilan';
import type { Echantillon } from '../simulation/course';
import { chrono, formater } from '../simulation/physio';
import { aller, jeu, maj, nb } from './jeu';
import { icone } from './icones';
import { rejouerLibre } from '../simulation/carriere';
import { saison } from './preparation';

let survol: number | null = null;
function courbe(trace: Echantillon[]) {
  const L = 1000, H = 230, km = trace.at(-1)?.km ?? 1, X = (k: number) => 34 + (k / km) * (L - 120), Y = (v: number) => H - 26 - (v / 100) * (H - 40);
  const ligne = (f: (e: Echantillon) => number) => 'M' + trace.map(e => `${X(e.km).toFixed(1)} ${Y(f(e)).toFixed(1)}`).join('L');
  const series = [{ nom: 'Moral', c: '#4a9fe0', f: (e: Echantillon) => e.moral }, { nom: 'Énergie', c: '#d98a1f', f: (e: Echantillon) => e.reserve * 100 }];
  const zones: [number, number][] = [];
  trace.forEach((e, i) => { if (e.creux) { const z = zones.at(-1); if (z && trace[i - 1]?.creux) z[1] = e.km; else zones.push([e.km, e.km]); } });
  const p = survol === null ? null : trace[survol];
  // Écarte les deux étiquettes de fin si les courbes se rejoignent.
  const fins = series.map(s => Y(s.f(trace.at(-1)!))); if (Math.abs(fins[0] - fins[1]) < 18) { const h = fins[0] <= fins[1] ? 0 : 1; fins[h] -= 9; fins[1 - h] += 9; }
  return html`<div class="legende">${series.map(s => html`<span><i style="background:${s.c}"></i>${s.nom}</span>`)}<span><i style="background:#fff3;height:13px"></i>Coup de mou</span></div>
  <div class="courbe" @pointermove=${(ev: PointerEvent) => { const r = (ev.currentTarget as HTMLElement).getBoundingClientRect(), k = ((((ev.clientX - r.left) / r.width) * L - 34) / (L - 120)) * km; survol = Math.max(0, Math.min(trace.length - 1, Math.round(k * 10) - 1)); jeu.dessiner(); }} @pointerleave=${() => { survol = null; jeu.dessiner(); }}>
    <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Moral et énergie au fil des kilomètres">
      ${zones.map(([a, b]) => svg`<rect x=${X(a)} y="14" width=${Math.max(4, X(b) - X(a))} height=${H - 40} rx="4" fill="#fff" opacity=".13"/>`)}
      ${[0, 50, 100].map(v => svg`<path d="M34 ${Y(v)}H${L - 86}" stroke="#fff" opacity=".14"/><text x="28" y=${Y(v) + 4} text-anchor="end">${v}</text>`)}
      ${Array.from({ length: Math.floor(km / 2) + 1 }, (_, i) => svg`<text x=${X(i * 2)} y=${H - 6} text-anchor="middle">${i * 2} km</text>`)}
      ${series.map((s, i) => svg`<path d=${ligne(s.f)} fill="none" stroke=${s.c} stroke-width="2.5" stroke-linejoin="round"/><text x=${L - 80} y=${fins[i] + 4}>${s.nom}</text>`)}
      ${p ? svg`<path d="M${X(p.km)} 14V${H - 26}" stroke="#fff" opacity=".6"/>${series.map(s => svg`<circle cx=${X(p.km)} cy=${Y(s.f(p))} r="5" fill=${s.c} stroke="#26313a" stroke-width="2"/>`)}` : ''}
    </svg>${p ? html`<div class="bulle" style=${p.km / km > 0.6 ? `right:${100 - (X(p.km) / L) * 100 + 1}%` : `left:${(X(p.km) / L) * 100 + 1}%`}><b>km ${nb(p.km, 1)}</b> · ${chrono(p.t)}<br>Moral ${Math.round(p.moral)} · Énergie ${Math.round(p.reserve * 100)}</div>` : nothing}</div>
  <details class="doux petit"><summary>Voir les chiffres</summary><table><tr><th>Km</th><th>Temps</th><th>Moral</th><th>Énergie</th></tr>${trace.filter((_, i) => i % 10 === 9).map(e => html`<tr><td>${nb(e.km, 1)}</td><td>${chrono(e.t)}</td><td>${Math.round(e.moral)}</td><td>${Math.round(e.reserve * 100)}</td></tr>`)}</table></details>`;
}
const ecarts = (l: Ligne[], vide: string) => l.length ? l.map(x => html`<div class="ecart"><span class="chiffre ${x.ecart > 0 ? 'mal' : 'bien'}">${x.ecart > 0 ? '+' : '−'}${formater(x.ecart)}</span><div><b>${x.titre}</b><p class="petit doux">${x.detail}</p></div></div>`) : html`<p class="doux">${vide}</p>`;

export const ecranBilan = (k: Carriere) => {
  const f = jeu.partie!.fin;
  if (!f) return html`<div class="page"><section class="panneau pile"><h2>Bilan introuvable</h2><button class="btn" @click=${() => aller('menu')}>Menu</button></section></div>`;
  const { resultat: r, bilan: b } = f, c = courseDe(k), ok = k.phase === 'reussite', o = c.objectifs.find(x => x.id === k.objectif) ?? c.objectifs[0];
  const atteint = r.fini && (o.secondes ? r.temps <= o.secondes : o.place ? r.place <= o.place : ok);
  const lent = r.temps - c.qualification, partie = (q: Ligne['quand']) => b.lignes.filter(l => l.quand === q).slice(0, k.libre ? 6 : 4);
  return html`<div class="page">
    <section class="panneau verdict"><div class="chiffre ${ok ? 'bien' : ''}">${r.fini ? chrono(r.temps) : r.abandon === 'barriere' ? 'Hors délai' : 'Abandon'}</div>
      <div><h2>${ok ? (k.libre ? 'Chrono battu' : 'Course validée') : k.libre ? 'Pas cette fois' : 'Course à refaire'}</h2><p>${ok ? `Tu passes avec ${formater(-lent)} d’avance.` : r.fini ? `Il manquait ${formater(lent)}. ${lent < 180 ? 'Trois fois rien. C’est bien ça le problème.' : 'La montagne n’a pas bougé, elle attendra.'}` : r.abandon === 'barriere' ? 'La barrière horaire a fermé avant toi.' : 'Tu as rendu ton dossard. Ça aussi, c’est une décision.'}${r.fini ? ` ${r.place}e sur ${c.peloton.taille}.` : ''}</p>
      ${o.id !== 'valider' ? html`<p class=${atteint ? 'bien' : 'doux'}>Ton objectif, « ${o.nom.toLowerCase()} » : ${atteint ? 'atteint.' : 'pas cette fois.'}</p>` : nothing}</div></section>
    ${f.classement ? html`<section class="panneau rang entre arrivee-duel"><div><h2>${f.duel! > 0 ? 'Tu as battu le 118' : 'Le 118 est passé devant'}</h2><p>${f.duel! > 0 ? `${Math.max(1, Math.round(f.duel!))} s d’avance. Il a applaudi. Il avait l’air content, c’est louche.` : `${Math.max(1, Math.round(-f.duel!))} s. Il sifflotait encore en passant l’arche.`}</p></div>${tableau(f.classement)}</section>` : nothing}
    <section class="panneau pile"><div><h2>Ce que tes choix ont changé</h2><p class="doux">La même course, rejouée en changeant une seule décision à la fois.</p></div>
      <div class=${k.libre ? 'deux' : 'trois'}>${k.libre ? nothing : html`<div><h3>Ces ${k.semaines} semaines</h3>${b.entrainement !== null ? html`<p class="petit">${b.entrainement > 0 ? html`Sans t’entraîner du tout : <b>${formater(b.entrainement)} de plus</b>.` : html`Tu es au départ avec trop de fatigue : <b>${formater(b.entrainement)} de perdu</b> par rapport au premier jour.`}</p>` : nothing}${ecarts(partie('vie'), 'Tes choix de vie se valaient tous, cette fois.')}</div>`}
      <div><h3>Pendant la course</h3>${ecarts(partie('pendant'), 'Aucune décision n’a vraiment changé ton temps.')}</div>
      <div><h3>Ton matériel</h3>${ecarts(partie('materiel'), 'Rien à redire sur ton équipement.')}
        ${b.manque.length ? html`<h3 style="margin-top:20px">À travailler</h3>${b.manque.slice(0, 4).map(m => html`<div class="ecart"><span class="chiffre">${formater(m.gain)}</span><div><b>${COMPETENCES[m.comp].nom} : ${Math.round(m.niveau)}</b><p class="petit doux">à gagner en montant à ${m.vise}</p></div></div>`)}` : nothing}</div></div></section>
    ${r.trace.length > 5 ? html`<section class="panneau pile"><h2>Dans les jambes et dans la tête</h2>${courbe(r.trace)}${r.etat.creuxPasses.length ? html`<p>${r.etat.creuxPasses.map(x => `Km ${nb(x.km, 1)} : c’était ${NOM_CAUSE[x.cause]}. `)}${r.fini ? 'Chaque creux traversé agrandit un peu la grotte : ton mental progresse.' : ''}</p>` : nothing}</section>` : nothing}
    <section class="panneau rang entre">${k.libre ? html`<p>Même parcours, autre météo, autres rencontres.</p>` : ok ? html`<div class="pile"><h3>Ta saison</h3>${saison()}<p class="doux">Le Tour des Aiguilles Pâles arrivera dans une prochaine version du jeu.</p></div>` : html`<p>Tu gardes tes acquis et ta fatigue. Quatre semaines pour mieux faire, 18 € d’inscription.</p>`}
      <div class="rang"><button class="btn petit-btn" @click=${() => aller('menu')}>${icone('retour')}Menu</button>${k.libre ? html`<button class="btn petit-btn" @click=${() => aller('libre')}>Autre pays</button>` : nothing}${ok && !k.libre ? html`<button class="btn or" @click=${() => aller('libre')}>Courir ailleurs</button>` : html`<button class="btn or" @click=${() => { if (k.libre) rejouerLibre(k); else repartir(k); jeu.partie!.fin = null; maj(); window.scrollTo(0, 0); }}>${k.libre ? 'Recommencer' : 'Se préparer de nouveau'}</button>`}</div></section></div>`;
};
