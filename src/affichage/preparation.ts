import { html, nothing } from 'lit-html';
import { ACTIVITE, ACTIVITES, JOURS, SEMAINES_TYPES } from '../donnees/entrainement';
import { ALIMENTS, CHAUSSURES, DEJEUNERS, OBJETS } from '../donnees/materiel';
import { CALENDRIER } from '../donnees/courses';
import { COMP_IDS, COMPETENCES } from '../donnees/competences';
import { EVENEMENTS_VIE } from '../donnees/evenementsVie';
import { courseDe, finirSemaine, graineCourse, meteoDe, repondreVie, type Carriere } from '../simulation/carriere';
import { courir, EFFORTS, STYLES_DESCENTE, STYLES_MONTEE, terrain } from '../simulation/course';
import { chrono, vma } from '../simulation/physio';
import type { EntreeCourse } from '../simulation/types';
import { COULEUR_PAYSAGE, profil } from './dessins';
import { aller, jeu, maj, nb, signe } from './jeu';

let onglet: 'semaine' | 'materiel' | 'parcours' = 'semaine', jourChoisi = 1;

const enTete = (k: Carriere) => {
  const c = k.coureur, reste = k.semaines - k.semaine, f = c.forme - c.fatigue;
  const etat = (v: string, n: string, mal = false) => html`<div class="etat"><div class="chiffre ${mal ? 'mal' : ''}">${v}</div><span>${n}</span></div>`;
  return html`<div class="barre-haut">
    <div class="panneau"><h2>${reste > 0 ? `J − ${reste * 7}` : 'C’est demain'}</h2><p class="doux">${courseDe(k).nom} · ${k.tentative === 1 ? '1re' : `${k.tentative}e`} tentative</p></div>
    <div class="panneau etats">
      ${etat(nb(c.forme), 'Forme')}
      ${etat(c.fatigue > c.forme * 1.7 && c.fatigue > 30 ? 'Très haute' : f < -6 ? 'Haute' : f < 5 ? 'Normale' : 'Basse', 'Fatigue', c.fatigue > c.forme * 1.7 && c.fatigue > 30)}
      ${etat(c.casse > 45 ? 'Abîmées' : c.casse > 25 ? 'Lourdes' : 'Fraîches', 'Jambes', c.casse > 45)}
      ${etat(nb(c.moral), 'Moral', c.moral < 40)}
      ${etat(nb(c.sommeil), 'Sommeil', c.sommeil < 50)}
      ${etat(`${c.argent} €`, 'Argent', c.argent < 0)}
    </div></div>`;
};

const panneauComp = (k: Carriere) => {
  const c = k.coureur, ex = courseDe(k).exigences;
  return html`<section class="panneau pile"><div><h3>Tes compétences</h3><p class="petit doux">Le trait clair : ce que demande la course.</p></div>
    ${COMP_IDS.map(id => { const d = k.dernier?.gains[id] ?? 0; return html`<div class="comp" title=${COMPETENCES[id].aide}>
      <span>${COMPETENCES[id].nom}</span><span class="n">${Math.round(c.comp[id])}</span><span class="d ${d > 0 ? 'bien' : 'mal'}">${signe(d)}</span>
      <div class="jauge"><i style="width:${c.comp[id]}%"></i>${ex[id] ? html`<em style="left:${ex[id]}%"></em>` : nothing}</div></div>`; })}
    <p class="petit doux">Vitesse maximale aérobie : environ ${nb(vma(c.comp), 1)} km/h.<br>Proches : ${c.proches > 65 ? 'ils te suivent' : c.proches > 40 ? 'ça va' : 'ils te voient peu'}.</p></section>`;
};

const jourJ = (k: Carriere, j: number) => k.semaine === k.semaines - 1 && j === 6;
function mettre(k: Carriere, j: number, id: string) { k.consigne.jours[j] = id; maj(); }
/** Rejoue la même semaine jusqu'à un événement, une blessure ou la course. */
function avancerPlusieurs(k: Carriere) {
  do finirSemaine(k); while (k.phase === 'preparation' && !k.evenement && !k.coureur.blessure && k.semaine < k.semaines - 1);
  maj();
}

const semaine = (k: Carriere) => {
  const jours = k.consigne.jours, c = k.coureur;
  const heures = jours.reduce((a, id, j) => a + (jourJ(k, j) ? 0 : ACTIVITE[id].heures), 0), charge = jours.reduce((a, id, j) => a + (jourJ(k, j) ? 0 : ACTIVITE[id].charge), 0);
  const ratio = charge / 7 / Math.max(18, c.forme);
  const dures = jours.some((id, j) => j < 6 && ACTIVITE[id].dure && ACTIVITE[jours[j + 1]].dure);
  const type = SEMAINES_TYPES.find(t => t.jours.every((x, i) => x === jours[i]));
  return html`<section class="panneau pile">
    <div class="rang entre"><h2>Semaine ${k.semaine + 1} sur ${k.semaines}</h2><span class="doux">${nb(heures, 1)} h prises sur ton temps libre</span></div>
    <div class="choix" role="group" aria-label="Semaines types">${SEMAINES_TYPES.map(t => html`<button class=${type === t ? 'pris' : ''} title=${t.detail} @click=${() => { k.consigne.jours = [...t.jours]; maj(); }}>${t.nom}</button>`)}</div>
    <div class="jours">${jours.map((id, j) => jourJ(k, j) ? html`<div class="jour" style="background:var(--or);color:#33270a"><span>${JOURS[j]}</span><b>Course</b><span></span></div>` : html`
      <button class="jour ${jourChoisi === j ? 'pris' : ''}" aria-pressed=${jourChoisi === j} @click=${() => { jourChoisi = j; jeu.dessiner(); }}><span class="petit doux">${JOURS[j]}</span><b>${ACTIVITE[id].court}</b><span class="charge" title="Charge"><i style="width:${ACTIVITE[id].charge}%"></i></span></button>`)}</div>
    ${jourJ(k, jourChoisi) ? nothing : html`<h3>${JOURS[jourChoisi]}, tu fais quoi ?</h3>
    <div class="activites">${ACTIVITES.map(a => html`<button class="carte ${jours[jourChoisi] === a.id ? 'pris' : ''}" ?disabled=${!!a.weekend && jourChoisi < 5} @click=${() => mettre(k, jourChoisi, a.id)}><b>${a.nom}</b><span class="petit doux">${a.weekend && jourChoisi < 5 ? 'Trop long en semaine, tu travailles.' : a.note}</span></button>`)}</div>`}
    <div class="rang"><label>Chaussures de la semaine <select @change=${(e: Event) => { k.consigne.chaussures = (e.target as HTMLSelectElement).value; maj(); }}>${Object.keys(c.chaussures).map(id => html`<option value=${id} ?selected=${k.consigne.chaussures === id}>${CHAUSSURES.find(x => x.id === id)!.nom} (${Math.round(c.chaussures[id])} km)</option>`)}</select></label>
      <label>À tester en sortie longue <select @change=${(e: Event) => { k.consigne.aliment = (e.target as HTMLSelectElement).value; maj(); }}>${ALIMENTS.map(a => html`<option value=${a.id} ?selected=${k.consigne.aliment === a.id}>${a.nom}${c.testes.includes(a.id) ? ' (testé)' : ''}</option>`)}</select></label></div>
    <div class="rang entre"><p class=${ratio > 1.7 ? 'mal' : 'doux'}>${c.blessure ? `${c.blessure.nom} : encore ${c.blessure.jours} jours sans courir.` : ratio > 1.7 ? 'Charge bien au-dessus de tes habitudes : risque de blessure.' : dures ? 'Deux séances dures d’affilée : la seconde rapportera moins.' : ratio < 0.7 ? 'Semaine légère : tu récupères, tu progresses peu.' : 'Charge raisonnable par rapport à ta forme.'}</p>
      <div class="rang"><button class="btn" ?disabled=${k.semaine >= k.semaines - 1} title="Répète cette semaine jusqu’à ce qu’il se passe quelque chose" @click=${() => avancerPlusieurs(k)}>Répéter et avancer</button><button class="btn or" @click=${() => { finirSemaine(k); maj(); }}>Vivre la semaine</button></div></div>
    ${k.dernier ? html`<div class="pile" style="gap:4px">${k.dernier.notes.map(n => html`<p>${n}</p>`)}${k.reponse ? html`<p class="doux">${k.reponse}</p>` : nothing}</div>` : html`<p class="doux">Choisis une semaine type, ou touche un jour pour le changer. Le corps progresse pendant le repos : garde-en.</p>`}
  </section>`;
};

const note = (n: string, v: number) => html`<div class="comp"><span>${n}</span><span></span><span class="n">${v}</span><div class="jauge"><i style="width:${v}%"></i></div></div>`;
function acheter(k: Carriere, id: string, prix: number, chaussure: boolean) {
  k.coureur.argent -= prix;
  if (chaussure) { k.coureur.chaussures[id] = 0; k.consigne.chaussures = id; } else { k.coureur.objets.push(id); k.sac.objets.push(id); }
  maj();
}
const materiel = (k: Carriere) => {
  const c = k.coureur, obl = courseDe(k).obligatoire;
  const bouton = (a: { id: string; prix: number }, aMoi: boolean, ch: boolean) => aMoi ? html`<b class="bien">À toi</b>` : html`<button class="btn" ?disabled=${c.argent < a.prix && !obl.includes(a.id)} @click=${() => acheter(k, a.id, a.prix, ch)}>${a.prix} €</button>`;
  return html`<section class="panneau pile"><div><h2>Chaussures</h2><p class="doux">Neuves, elles donnent des ampoules. Compte 35 km pour les faire à ton pied.</p></div>
    <div class="cartes">${CHAUSSURES.map(x => html`<div class="carte"><h3>${x.nom}</h3><p class="petit doux" style="min-height:58px">${x.note}</p>${note('Accroche', x.accroche)}${note('Amorti', x.amorti)}${note('Confort', x.confort)}<p class="petit doux">${x.poids} g la paire${x.id in c.chaussures ? ` · ${Math.round(c.chaussures[x.id])} km sur ${x.vie}` : ''}</p>${bouton(x, x.id in c.chaussures, true)}</div>`)}</div>
    <h2>Le reste</h2><div class="cartes">${OBJETS.map(x => html`<div class="carte"><h3>${x.nom}</h3><p class="petit doux">${x.note}</p><p class="petit doux">${x.poids} g</p>${bouton(x, c.objets.includes(x.id), false)}</div>`)}</div></section>`;
};

const parcours = (k: Carriere) => {
  const c = courseDe(k);
  return html`<section class="panneau pile"><div><h2>${c.nom}</h2><p class="doux">${c.resume}</p></div>${profil(c)}
    <p><b>À battre pour valider : ${chrono(c.qualification)}.</b> Au-dessus, il faudra se préparer de nouveau et la recommencer. En avril là-haut : de ${c.climat.tMin} à ${c.climat.tMax} °C, une chance sur trois de pluie.</p>
    <div class="sections">${c.sections.map(s => html`<div class="ligne-section"><i style="background:${COULEUR_PAYSAGE[s.paysage]}"></i><div><h3>${s.nom}</h3><span class="petit doux">${nb(s.longueur / 1000, 1)} km · ${s.denivele > 0 ? '+' : '−'}${Math.abs(s.denivele)} m</span></div><p class="petit">${k.coureur.reperages ? s.texte : 'Va le reconnaître un week-end pour en savoir plus.'}</p><p class="petit doux">${s.technicite > 0.45 ? 'Très technique' : s.technicite > 0.2 ? 'Technique' : 'Roulant'}</p></div>`)}</div>
    <h3>Ta saison</h3><div class="cartes">${CALENDRIER.map(x => html`<div class="carte ${x.id === k.courseId ? 'pris' : ''}" style=${x.ouvert ? '' : 'opacity:.6'}><b>${x.nom}</b><span class="petit doux">${x.ouvert ? x.detail : `Verrouillée · ${x.detail}`}</span></div>`)}</div></section>`;
};

const evenement = (k: Carriere) => {
  const e = EVENEMENTS_VIE.find(x => x.id === k.evenement);
  return e ? html`<div class="modale"><div class="panneau" role="dialog" aria-modal="true" aria-label=${e.qui}><h2>${e.qui}</h2><p class="dit">${e.texte}</p>${e.choix.map((c, i) => html`<button class="carte" data-choix @click=${() => { repondreVie(k, i); maj(); }}><b>${c.nom}</b></button>`)}</div></div>` : nothing;
};
export const ecranPreparation = (k: Carriere) => html`<div class="page">${enTete(k)}
  <div class="rang entre"><nav class="onglets">${([['semaine', 'Semaine'], ['materiel', 'Matériel'], ['parcours', 'Parcours']] as const).map(([id, n]) => html`<button class=${onglet === id ? 'pris' : ''} @click=${() => { onglet = id; jeu.dessiner(); }}>${n}</button>`)}</nav><button class="btn" @click=${() => aller('menu')}>Menu</button></div>
  <div class="preparation">${onglet === 'semaine' ? semaine(k) : onglet === 'materiel' ? materiel(k) : parcours(k)}${panneauComp(k)}</div></div>${evenement(k)}`;

/* ---------- Le plan de course ---------- */
export const entreeDe = (k: Carriere): EntreeCourse => ({ coureur: structuredClone(k.coureur), course: courseDe(k), meteo: meteoDe(k), sac: structuredClone(k.sac), dejeuner: k.dejeuner, graine: graineCourse(k) });
export function planParDefaut(k: Carriere) {
  courseDe(k).sections.forEach((s, i) => { k.plan[`effort:${i}`] ??= 'soutenu'; const t = terrain(s); if (t !== 'plat') k.plan[`style:${i}`] ??= t === 'montee' ? 'mixte' : 'normal'; k.plan[`manger:${i}`] ??= 'rien'; });
}
let memo = { cle: '', texte: '' };
/** Estimation volontairement floue : d'autres aléas que ceux du jour J, et une marge qui dépend de l'expérience. */
function estimation(k: Carriere): string {
  const cle = JSON.stringify([k.plan, k.sac, k.dejeuner, k.tentative]);
  if (memo.cle !== cle) {
    const e = entreeDe(k), t = [1, 2, 3, 4, 5].map(n => courir({ ...e, graine: e.graine + n * 997 }, k.plan).temps).sort((a, b) => a - b)[2] / 60;
    const marge = 3 + (60 - Math.min(60, k.coureur.comp.allure)) / 15, h = (m: number) => { const a = Math.round(m / 2) * 2; return `${Math.floor(a / 60)} h ${String(a % 60).padStart(2, '0')}`; };
    memo = { cle, texte: `entre ${h(t - marge)} et ${h(t + marge)}` };
  }
  return memo.texte;
}
export const boutons = (l: readonly { id: string; nom: string; detail?: string }[], v: string | undefined, f: (id: string) => void, etiquette: string) => html`<div class="choix" role="group" aria-label=${etiquette}>${l.map(x => html`<button class=${v === x.id ? 'pris' : ''} aria-pressed=${v === x.id} title=${x.detail ?? ''} @click=${() => f(x.id)}>${x.nom}</button>`)}</div>`;

export const ecranPlan = (k: Carriere, partir: () => void) => {
  planParDefaut(k);
  const c = courseDe(k), m = meteoDe(k), co = k.coureur, sac = k.sac, manque = c.obligatoire.filter(o => !sac.objets.includes(o));
  const poids = (sac.objets.reduce((a, o) => a + (OBJETS.find(x => x.id === o)?.poids ?? 0), 350) + ALIMENTS.reduce((a, x) => a + x.poids * sac.aliments[x.id], 0) + sac.eau) / 1000;
  const mettrePlan = (cle: string) => (id: string) => { k.plan[cle] = id; maj(); };
  return html`<div class="page">${enTete(k)}
  <section class="panneau pile"><div class="rang entre"><div><h2>Ton plan de course</h2><p class="doux">Tu pourras tout changer en courant, à l’entrée de chaque partie.</p></div>
    <p>Prévisions : <b>${m.temperature} °C, ${m.pluie ? 'pluie' : 'sec'}, vent ${m.vent} km/h</b></p></div>
    ${profil(c, { hauteur: 170 })}
    <div class="sections">${c.sections.map((s, i) => { const t = terrain(s); return html`<div class="ligne-section"><i style="background:${COULEUR_PAYSAGE[s.paysage]}"></i>
      <div><h3>${s.nom}</h3><span class="petit doux">${nb(s.longueur / 1000, 1)} km · ${s.denivele > 0 ? '+' : '−'}${Math.abs(s.denivele)} m${s.ravito ? ' · ravito à la fin' : ''}</span></div>
      ${boutons(EFFORTS, k.plan[`effort:${i}`], mettrePlan(`effort:${i}`), `Effort, ${s.nom}`)}
      ${t === 'plat' ? html`<span></span>` : boutons(t === 'montee' ? STYLES_MONTEE : STYLES_DESCENTE, k.plan[`style:${i}`], mettrePlan(`style:${i}`), `Style, ${s.nom}`)}</div>`; })}</div>
    <p>Avec ce plan, ton carnet dit <b>${estimation(k)}</b>. Il faut ${chrono(c.qualification)} pour valider. Le carnet n’a jamais couru.</p></section>
  <div class="deux"><section class="panneau pile"><h2>Le sac <span class="doux petit">${nb(poids, 1)} kg</span></h2>
      <div><p class="doux">Chaussures</p>${boutons(Object.keys(co.chaussures).map(id => ({ id, nom: `${CHAUSSURES.find(x => x.id === id)!.nom} (${Math.round(co.chaussures[id])} km)` })), sac.chaussures, id => { sac.chaussures = id; maj(); }, 'Chaussures')}</div>
      <div><p class="doux">Objets</p><div class="choix">${OBJETS.map(o => { const a = co.objets.includes(o.id), d = sac.objets.includes(o.id), ob = c.obligatoire.includes(o.id); return html`<button class=${d ? 'pris' : ''} aria-pressed=${d} title=${o.note} ?disabled=${!a && co.argent < o.prix && !ob} @click=${() => { if (!a) return acheter(k, o.id, o.prix, false); sac.objets = d ? sac.objets.filter(x => x !== o.id) : [...sac.objets, o.id]; maj(); }}>${o.nom}${ob ? ' (obligatoire)' : ''}${a ? '' : ` · ${o.prix} €`}</button>`; })}</div></div>
      <div><p class="doux">Eau au départ</p>${boutons([0, 250, 500, 750, 1000].map(x => ({ id: String(x), nom: x ? `${x} mL` : 'Rien' })), String(sac.eau), id => { sac.eau = +id; maj(); }, 'Eau')}</div>
      <div class="rang">${ALIMENTS.map(a => html`<div><p class="doux petit">${a.nom}${co.testes.includes(a.id) ? '' : ' · jamais testé'}</p><div class="compteur"><button aria-label="Retirer : ${a.nom}" @click=${() => { sac.aliments[a.id] = Math.max(0, sac.aliments[a.id] - 1); maj(); }}>−</button><b>${sac.aliments[a.id]}</b><button aria-label="Ajouter : ${a.nom}" @click=${() => { sac.aliments[a.id] = Math.min(5, sac.aliments[a.id] + 1); maj(); }}>+</button></div></div>`)}</div></section>
    <section class="panneau pile"><h2>Ton objectif</h2><p class="doux">Valider suffit pour continuer la saison. Le reste, c’est pour toi.</p>${boutons(c.objectifs, k.objectif, id => { k.objectif = id; maj(); }, 'Objectif')}
      <h2>Le matin</h2><div class="cartes">${DEJEUNERS.map(d => html`<button class="carte ${k.dejeuner === d.id ? 'pris' : ''}" aria-pressed=${k.dejeuner === d.id} @click=${() => { k.dejeuner = d.id; maj(); }}><b>${d.nom}</b><span class="petit doux">${d.detail}</span></button>`)}</div>
      ${co.blessure ? html`<p class="mal">${co.blessure.nom} : tu peux courir, mais ça se paiera.</p>` : nothing}
      ${manque.length ? html`<p class="mal">Il manque du matériel obligatoire : ${manque.map(id => OBJETS.find(o => o.id === id)!.nom.toLowerCase()).join(', ')}.${co.argent < 5 ? ' Inès t’avance l’argent.' : ''}</p>` : nothing}
      <div class="rang"><button class="btn or" ?disabled=${manque.length > 0} @click=${partir}>Aller au départ</button><button class="lien" @click=${() => aller('menu')}>Menu</button></div></section></div></div>`;
};
