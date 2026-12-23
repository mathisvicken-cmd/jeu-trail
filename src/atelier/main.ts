import '@fontsource/barlow/latin-400.css'; import '@fontsource/barlow/latin-600.css'; import '@fontsource/barlow-condensed/latin-700.css'; import './atelier.css';
import { html, nothing, render } from 'lit-html';
import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { APRES, AVANT, FICHES, NORMAL, type Fiche, type Reglages } from '../rendu3d/essayeur';
import { ANGLES, planche, Studio, type Vue } from '../rendu3d/plateau';
import { bilan, cle, compter, enTexte, etat, type Avis } from './avis';

/** L'atelier : Mathis joue chaque geste, le regarde sous tous les angles, et dit s'il est bon ou raté. */
const CLE = 'encore-un-col:atelier', PAS = 1 / 60, OBJETS: [string, string][] = [['gourde', 'Gourde'], ['gobelet', 'Gobelet'], ['gel', 'Gel'], ['compote', 'Compote'], ['barre', 'Barre'], ['tarte', 'Tarte'], ['orange', 'Orange'], ['raisin', 'Raisin'], ['mangue', 'Mangue']];
const lire = (): Record<string, Avis> => { try { return JSON.parse(localStorage.getItem(CLE) ?? '{}'); } catch { return {}; } };
const avis = lire(), app = document.getElementById('app')!, canvas = document.createElement('canvas'); canvas.tabIndex = -1;
let F: Fiche = FICHES.find(f => f.id === new URLSearchParams(location.search).get('geste')) ?? FICHES[0], objet = F.objet, r: Reglages = { ...NORMAL }, vue: Vue | 'libre' = 'trois-quarts', joue = true, allure = 1, copie = '', ips = 0, reste = 0, S: Studio | null = null, pret = false;
const cam = new PerspectiveCamera(32, 1, 0.05, 60); let orbite: OrbitControls | null = null; const suivi = new Vector3();

const fiche = (): Fiche => (objet && F.objet && !F.bras && objet !== F.objet ? { ...F, objet, dur: Math.max(F.dur, objet === 'gourde' || objet === 'gobelet' ? 4.4 : 4.8) } : F);
/** Le geste repart de zéro avec le même hasard : revenir en arrière montre exactement la même chose. */
function rejouer(t = 0) { if (!S || !pret) return; S.poser(fiche(), r); aller(t); }
function aller(t: number) { let E = S!.E!; if (t < E.t - 1e-6) E = S!.poser(fiche(), r); while (E.t + PAS <= t + 1e-6 && E.t < E.duree) E.pas(PAS); suivre(); }
function suivre() { const c = S!.centre, d = c.clone().sub(suivi); suivi.copy(c); cam.position.add(d); orbite!.target.add(d); if (vue !== 'libre' && Math.abs(S!.E!.cap) > 1e-4) cadrer(); }
function cadrer() { if (vue === 'libre') return; const a = ANGLES[vue] + (S!.E?.cap ?? 0), C = S!.centre, l = cam.position.distanceTo(orbite!.target), D = l > 1 && l < 9 ? l : 4.1; suivi.copy(C); orbite!.target.copy(C); cam.position.set(C.x + Math.sin(a) * D * 0.992, C.y + D * 0.12, C.z + Math.cos(a) * D * 0.992); }
function regler(x: Partial<Reglages>) { r = { ...r, ...x }; const t = S?.E?.t ?? 0; rejouer(t); voir(); }
function prendre(f: Fiche) { F = f; objet = f.objet; r = { ...r, pente: 0, vitesse: null }; history.replaceState(null, '', `?geste=${f.id}`); reste = 0; joue = true; rejouer(); voir(); document.querySelector('.geste.pris')?.scrollIntoView({ block: 'nearest' }); }
function juger(v: 'bon' | 'rate' | null, note?: string) {
  const k = cle(F.id, r.femme), a = avis[k]; if (v === null) delete avis[k]; else avis[k] = { v, note: note ?? a?.note ?? '', n: F.n ?? 1, a: v === a?.v ? a.a : Math.max(0, (S?.E?.t ?? AVANT) - AVANT), ou: decrire() };
  localStorage.setItem(CLE, JSON.stringify(avis)); copie = ''; voir();
}
const pc = (x: number) => `${Math.round(x * 100)} %`, vitesse = () => r.vitesse ?? F.v, pente = () => r.pente || F.pente || 0;
const decrire = () => [r.gilet ? 'gilet' : 'ceinture', r.veste && 'veste', r.batons && !F.batons && 'bâtons', objet && objet !== F.objet && OBJETS.find(o => o[0] === objet)?.[1].toLowerCase(), r.main === 'l' && 'main gauche', r.pente && `pente ${pc(r.pente)}`, r.vitesse !== null && `${(r.vitesse * 3.6).toFixed(1).replace('.', ',')} km/h`, r.fatigue !== NORMAL.fatigue && `fatigue ${pc(r.fatigue)}`, vue !== 'libre' && `vu de ${vue}`].filter(Boolean).join(', ');
async function copier() { const t = enTexte(avis); try { await navigator.clipboard.writeText(t); copie = 'Liste copiée. Colle-la dans notre conversation.'; } catch { copie = 'Copie refusée par le navigateur : sélectionne le texte ci-dessous.'; } voir(); }

const seg = <T,>(l: [T, string][], v: T, f: (x: T) => void, nom: string) => html`<div class="seg" role="group" aria-label=${nom}>${l.map(([x, t]) => html`<button class=${x === v ? 'pris' : ''} aria-pressed=${x === v} @click=${() => f(x)}>${t}</button>`)}</div>`;
const pastille = (f: Fiche, femme: boolean) => { const e = etat(avis[cle(f.id, femme)], f), t = { bon: '✓', rate: '✕', revoir: femme ? 'F' : 'H', rien: femme ? 'F' : 'H' }[e]; return html`<i class="avis ${e}" style="font-style:normal" title="${femme ? 'Femme' : 'Homme'} : ${{ bon: 'bon', rate: 'raté', revoir: 'refait, à revoir', rien: 'pas encore vu' }[e]}">${t}</i>`; };
function voir() {
  const c = compter(avis), a = avis[cle(F.id, r.femme)], e = etat(a, F), E = S?.E, D = AVANT + fiche().dur + APRES, t = Math.max(0, E?.t ?? 0), familles = [...new Set(FICHES.map(f => f.famille))];
  render(html`
    <nav class="liste" aria-label="Les gestes"><header><h1>L’atelier des gestes</h1><p class="doux">${bilan(c)}</p><div class="jauge"><i style="width:${(c.bons / c.total) * 100}%"></i><i style="width:${(c.rates / c.total) * 100}%"></i></div></header>
      ${familles.map(n => html`<h3>${n}</h3>${FICHES.filter(f => f.famille === n).map(f => html`<button class="geste ${f === F ? 'pris' : ''}" @click=${() => prendre(f)}><span>${f.nom}</span>${pastille(f, false)}${pastille(f, true)}</button>`)}`)}</nav>
    <section class="scene">${canvas}<div class="haut">${seg<Vue | 'libre'>([['face', 'Face'], ['trois-quarts', '¾'], ['profil', 'Profil'], ['dos', 'Dos'], ['libre', 'Libre']], vue, v => { vue = v; cadrer(); voir(); }, 'Vue')}<p class="compte" id="compte"></p></div>${pret ? nothing : html`<div class="attente">Le coureur arrive…</div>`}</section>
    <section class="temps"><div class="frise"><input type="range" aria-label="Moment du geste" min="0" max=${D} step=${PAS} .value=${String(t)} id="frise" @input=${(x: Event) => { joue = false; aller(+(x.target as HTMLInputElement).value); voir(); }} /><b style="left:${(AVANT / D) * 100}%;width:${(fiche().dur / D) * 100}%"></b></div>
      <div class="rang entre"><div class="rang"><button class="bouton lire" @click=${() => { joue = !joue; voir(); }}>${joue ? 'Pause' : 'Lire'}</button><button class="bouton" title="Flèche gauche" @click=${() => image(-1)}>− 1 image</button><button class="bouton" title="Flèche droite" @click=${() => image(1)}>+ 1 image</button></div><output id="moment" style="font-variant-numeric:tabular-nums"></output>${seg([[1, '× 1'], [0.5, '½'], [0.25, '¼'], [0.1, '⅒']], allure, v => { allure = v; joue = true; voir(); }, 'Vitesse de lecture')}</div></section>
    <aside class="cote"><div class="bloc"><h2>${F.nom}</h2>${seg([[false, 'Homme'], [true, 'Femme']], r.femme, v => regler({ femme: v }), 'Coureur')}
        <div class="rang">${seg([[true, 'Gilet'], [false, 'Ceinture']], r.gilet, v => regler({ gilet: v }), 'Portage')}${seg([[false, 'T-shirt'], [true, 'Veste']], r.veste, v => regler({ veste: v }), 'Haut')}</div>
        ${F.batons ? nothing : seg([[false, 'Sans bâtons'], [true, 'Avec bâtons']], r.batons, v => regler({ batons: v }), 'Bâtons')}
        ${F.objet && !F.bras ? html`<label class="ligne large"><span>Objet</span><select @change=${(x: Event) => { objet = (x.target as HTMLSelectElement).value; rejouer(S?.E?.t ?? 0); voir(); }}>${OBJETS.map(([k, n]) => html`<option value=${k} ?selected=${k === objet}>${n}</option>`)}</select></label>` : nothing}
        ${(F.objet || F.bras) && !F.batons && !r.batons ? seg([['r', 'Main droite'], ['l', 'Main gauche']] as ['l' | 'r', string][], r.main, v => regler({ main: v }), 'Main') : nothing}
        <label class="ligne"><span>Pente</span><input type="range" min="-35" max="40" step="1" .value=${String(Math.round(pente() * 100))} @input=${(x: Event) => regler({ pente: +(x.target as HTMLInputElement).value / 100 || 0.0001 })} /><output>${pc(pente())}</output></label>
        <label class="ligne"><span>Vitesse</span><input type="range" min="0" max="20" step="0.5" .value=${String(vitesse() * 3.6)} @input=${(x: Event) => regler({ vitesse: +(x.target as HTMLInputElement).value / 3.6 })} /><output>${(vitesse() * 3.6).toFixed(0)} km/h</output></label>
        <label class="ligne"><span>Fatigue</span><input type="range" min="0" max="100" step="5" .value=${String(r.fatigue * 100)} @input=${(x: Event) => regler({ fatigue: +(x.target as HTMLInputElement).value / 100 })} /><output>${pc(r.fatigue)}</output></label>
        <button class="lien" @click=${() => { objet = F.objet; regler({ ...NORMAL, femme: r.femme }); }}>Revenir aux réglages du geste</button></div>
      <div class="bloc verdict"><h3>Ton avis, ${r.femme ? 'pour la femme' : 'pour l’homme'}</h3>${e === 'revoir' ? html`<p class="doux">Ce geste a été refait depuis ton dernier avis (${a!.v === 'bon' ? 'bon' : 'raté'}). Regarde-le à nouveau.</p>` : nothing}
        <div class="rang"><button class="oui ${e === 'bon' ? 'pris' : ''}" @click=${() => juger('bon')}>Bon</button><button class="non ${e === 'rate' ? 'pris' : ''}" @click=${() => { joue = false; juger('rate'); document.querySelector('textarea')?.focus(); }}>Raté</button></div>
        <textarea aria-label="Remarque" placeholder="Ce qui ne va pas, si quelque chose ne va pas" .value=${a?.note ?? ''} @change=${(x: Event) => juger(a?.v ?? 'rate', (x.target as HTMLTextAreaElement).value)}></textarea>${a ? html`<button class="lien" @click=${() => juger(null)}>Effacer cet avis</button>` : nothing}</div>
      <div class="bloc"><button class="bouton copier" ?disabled=${!Object.keys(avis).length} @click=${copier}>Copier la liste de mes avis</button><p class="doux" role="status">${copie || 'Tes avis restent sur cet ordinateur. Copie la liste pour me la donner.'}</p>${copie.startsWith('Copie refusée') ? html`<textarea readonly .value=${enTexte(avis)}></textarea>` : nothing}</div>
      <p class="doux">Clavier : espace pour lire, flèches gauche et droite pour une image, haut et bas pour changer de geste, B pour bon, R pour raté. Souris : glisser pour tourner, molette pour zoomer.</p></aside>`, app);
  heure();
}
function image(n: number) { joue = false; aller(Math.min(S!.E!.duree, Math.max(0, S!.E!.t + n * PAS))); voir(); }
function heure() { const E = S?.E, f = document.getElementById('frise') as HTMLInputElement | null; if (!E) return; if (f) f.value = String(E.t); document.getElementById('moment')!.textContent = `${(E.t - AVANT).toFixed(2).replace('.', ',')} s, image ${Math.round(Math.max(0, E.t) * 60)}`; const p = S!.poids; document.getElementById('compte')!.textContent = `${ips} images/s, ${p.triangles.toLocaleString('fr')} triangles, ${p.appels} appels`; }

if (new URLSearchParams(location.search).has('banc')) { // Pour mes propres contrôles : des planches d'images, sans l'interface.
  document.body.style.overflow = 'auto'; document.body.append(canvas); S = new Studio(canvas); await S.charger(); Object.assign(window, { planche: (id: string, x: object, o: object) => planche(S!, id, x, o as never), FICHES }); document.title = 'pret';
} else {
  voir(); S = new Studio(canvas); await S.charger(); pret = true; S.poser(F, r); cam.position.set(-2.6, 1.6, 3.2); orbite = new OrbitControls(cam, canvas); orbite.enablePan = false; orbite.minDistance = 0.7; orbite.maxDistance = 9; orbite.addEventListener('start', () => { if (vue !== 'libre') { vue = 'libre'; voir(); } }); cadrer(); aller(0); voir();
  addEventListener('keydown', x => { if (x.target instanceof HTMLTextAreaElement || x.target instanceof HTMLSelectElement || x.metaKey || x.ctrlKey) return; const i = FICHES.indexOf(F), f: Record<string, () => void> = { ' ': () => { joue = !joue; voir(); }, ArrowLeft: () => image(-1), ArrowRight: () => image(1), ArrowUp: () => prendre(FICHES[(i + FICHES.length - 1) % FICHES.length]), ArrowDown: () => prendre(FICHES[(i + 1) % FICHES.length]), b: () => juger('bon'), r: () => juger('rate') }, g = f[x.key.length === 1 ? x.key.toLowerCase() : x.key]; if (g) { x.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); g(); } });
  let avant = performance.now(), n = 0, t0 = avant; const boucle = (t: number) => {
    const dt = Math.min(0.1, (t - avant) / 1000); avant = t; n++; if (t - t0 > 1000) { ips = Math.round((n * 1000) / (t - t0)); n = 0; t0 = t; }
    if (joue && S!.E) { reste += dt * allure; const E = S!.E; while (reste >= PAS) { reste -= PAS; if (E.t < E.duree) E.pas(PAS); } if (E.t >= E.duree) { rejouer(); } else suivre(); }
    const b = canvas.parentElement!.getBoundingClientRect(), q = Math.min(2, devicePixelRatio), W = Math.round(b.width), H = Math.round(b.height); if (canvas.width !== Math.floor(W * q) || canvas.height !== Math.floor(H * q)) { S!.r.setPixelRatio(q); S!.r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }
    orbite!.update(); S!.dessiner(cam); heure(); requestAnimationFrame(boucle);
  }; requestAnimationFrame(boucle); Object.assign(window, { atelier: { aller: (x: number) => { joue = false; aller(x); voir(); }, prendre: (id: string) => prendre(FICHES.find(f => f.id === id)!) } });
}
