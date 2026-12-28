// 🎨 Thèmes à débloquer : couleurs de toute l'appli pour La ville, Les cartes et L'affiche.
// (Le thème de base reste dans ui.js.)
const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
const mx = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// ambiance : [nom, fond, encre, gris, couleur principale, sombre ?, texte sur l'image]
export const AMB = {
  bleue: ['Heure bleue', '#1B1D36', '#F5F0F4', '#B4AFCB', '#8B66CC', true, '#FFFFFF'],
  couchant: ['Couchant', '#FFF1E6', '#35182F', '#7E5C6A', '#C4315C', false, '#FFFFFF'],
  neige: ['Première neige', '#F0F4F9', '#1E2A3D', '#5A687D', '#2D4F86', false, '#1B2638'],
  pluie: ['Soir de pluie', '#10242B', '#EAF3EF', '#9DB7B5', '#2B8389', true, '#FFFFFF'],
  nuit: ['Pleine lune', '#0C1024', '#F1F2FB', '#A2A8C9', '#5B6BC8', true, '#FFFFFF'],
  aube: ['Aube claire', '#FFF8F0', '#2B3340', '#6A7180', '#B4482C', false, '#1B2638'],
};
// encres : [nom, couleur du fond de l'affiche, couleur imprimée]
export const INK = {
  rouge: ['Rouge et crème', '#E3352B', '#FFF0D9'],
  bleu: ['Bleu et rose', '#1F3FBF', '#FFC9D6'],
  vert: ['Vert et citron', '#0F5B43', '#F3EE8B'],
  noir: ['Noir et orange', '#161413', '#FF7A2F'],
  rose: ['Rose et bordeaux', '#F79AB4', '#5A0F2E'],
  jaune: ['Jaune et nuit', '#F6C21C', '#1B1C4A'],
};
// Univers rétro : toute l'appli change (fonds, cartes, boutons, titres, motif)
// [nom, fond, encre, gris, couleur principale, sombre ?, carte, décor, motif]
export const WORLDS = {
  console: ['Console', '#C6D1A2', '#1D2B14', '#4C5C37', '#4A6829', false, '#DFE7C2', '', 'croix'],
  foret: ['Forêt', '#E4F0D6', '#1C3221', '#56705B', '#2E7D4F', false, '#FBFFF5', 'foret', 'feuille'],
  chambre: ['Chambre', '#E4E7FA', '#22254A', '#5F638E', '#4F5BC4', false, '#FFFFFF', 'chambre', 'lune'],
  bonbon: ['Bonbon', '#FFE4F0', '#4A1D3A', '#8A5676', '#C63F87', false, '#FFFAFD', '', 'coeur'],
  plage: ['Plage', '#FFEBC8', '#3B2430', '#80606A', '#CF4A56', false, '#FFFBF2', 'plage', 'vague'],
  neige: ['Montagne', '#E3EEF8', '#1B2F46', '#566C85', '#2F6FA8', false, '#FFFFFF', 'neige', 'flocon'],
  biblio: ['Bibliothèque', '#F0E1C8', '#3A2114', '#7A5D46', '#8E2742', false, '#FFF8EB', 'biblio', 'livre'],
  terminal: ['Terminal', '#0A130D', '#C9F7D3', '#76AD85', '#1F7F48', true, '#122218', '', 'curseur'],
  arcade: ['Arcade', '#1B0F3B', '#FFF2FB', '#B9A6DC', '#CF3580', true, '#2A1A56', 'arcade', 'fantome'],
  espace: ['Espace', '#110D2B', '#F2F0FF', '#A9A2D8', '#7657DC', true, '#1E1845', 'espace', 'etoile'],
};
const lum = (c) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11; };
function build(base, bg, ink, muted, pri, dark) {
  return { ...base, dark, bg, ink, muted, pri, card: dark ? mx(bg, '#FFFFFF', 0.08) : '#FFFFFF', line: mx(bg, ink, dark ? 0.17 : 0.12), priSoft: dark ? mx(bg, pri, 0.38) : mx(pri, '#FFFFFF', 0.88), priInk: dark ? mx(pri, '#FFFFFF', 0.72) : mx(pri, '#000000', 0.25), soft: dark ? mx(bg, pri, 0.6) : mx(pri, '#FFFFFF', 0.65), shadow: dark ? 0 : base.shadow };
}
export function skinTheme(set, LIGHT, DARK) {
  const k = set.skin;
  if (k === 'ville') { const a = AMB[set.amb] || AMB.bleue; return { ...build(a[5] ? DARK : LIGHT, a[1], a[2], a[3], a[4], a[5]), skin: 'ville' }; }
  if (k === 'cartes') return { ...build(LIGHT, '#F3F1F4', '#1C1722', '#67606F', '#3E2A63', false), skin: 'cartes' };
  if (WORLDS[k]) {
    const [, bg, ink, muted, pri, dark, card, scene, motif] = WORLDS[k], t = build(dark ? DARK : LIGHT, bg, ink, muted, pri, dark);
    return { ...t, card, line: mx(card, ink, dark ? 0.3 : 0.22), skin: k, scene, motif, bgdot: mx(bg, dark ? '#FFFFFF' : ink, dark ? 0.09 : 0.08) };
  }
  if (k === 'affiche') {
    const i = INK[set.ink] || INK.rouge, dk = lum(i[1]) < lum(i[2]) ? i[1] : i[2], lt = dk === i[1] ? i[2] : i[1];
    const pri = set.ink === 'noir' ? '#C24E10' : dk;
    return { ...build(LIGHT, mx(lt, '#FFFFFF', 0.62), mx(dk, '#000000', 0.72), mx(mx(dk, '#000000', 0.45), '#FFFFFF', 0.3), pri, false), skin: 'affiche', i1: i[1], i2: i[2] };
  }
  return null;
}
