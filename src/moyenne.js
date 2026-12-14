// Calcul des moyennes, au plus près des règles de Pronote.
// - coefficient 0 : la note ne compte pas ;
// - « Abs. zéro » et « Non rendu zéro » comptent pour 0 ; absent, dispensé, non noté… ne comptent pas ;
// - note non ramenée sur 20 : on additionne les points (Σ note×coef / Σ barème×coef) ;
// - note ramenée sur 20 : elle compte comme une note sur 20 ;
// - note bonus : seuls les points au-dessus de la moyenne du barème s'ajoutent ;
// - note facultative : elle ne compte que si elle fait monter la moyenne.
// Pronote peut encore avoir des réglages que l'appli ne voit pas (sous-matières, coefficients des matières) :
// les simulations partent donc de la moyenne affichée par Pronote et y ajoutent seulement l'écart calculé.

export const KIND_LABEL = { 1: 'Abs.', 2: 'Disp.', 3: 'Inapte', 4: 'N.Not.', 5: 'N.Rendu', 6: 'Abs. 0', 7: 'N.Rendu 0', 8: 'Félic.' };
const coefOf = (g) => (g.coef === null || g.coef === undefined || isNaN(Number(g.coef)) ? 1 : Number(g.coef));
// La note compte-t-elle dans la moyenne ?
export function counts(g) {
  if (coefOf(g) <= 0 || !g.outOf) return false;
  if (g.kind === 6 || g.kind === 7) return true;
  return g.kind === 0 && g.value !== null && g.value !== undefined && !isNaN(g.value);
}
const pts = (g) => (g.kind === 6 || g.kind === 7 ? 0 : Number(g.value));
// Points et barème d'une note, prêts à additionner
function part(g) {
  const c = coefOf(g), v = pts(g), o = Number(g.outOf) || 20;
  return g.o20 ? { n: (v / o) * 20 * c, d: 20 * c } : { n: v * c, d: o * c };
}

// Moyenne sur 20 d'une liste de notes (une matière)
export function subjectAvg(list) {
  const ok = (list || []).filter(counts);
  let n = 0, d = 0;
  ok.filter((g) => !g.bonus && !g.opt).forEach((g) => { const p = part(g); n += p.n; d += p.d; });
  // facultatives : de la meilleure à la moins bonne, gardées seulement si elles font monter la moyenne
  ok.filter((g) => g.opt && !g.bonus).sort((a, b) => pts(b) / b.outOf - pts(a) / a.outOf).forEach((g) => {
    const p = part(g);
    if (!d || (n + p.n) / (d + p.d) > n / d) { n += p.n; d += p.d; }
  });
  if (!d) return null;
  // bonus : les points au-dessus de la moitié du barème s'ajoutent, sans augmenter le barème
  ok.filter((g) => g.bonus).forEach((g) => {
    const c = coefOf(g), o = Number(g.outOf) || 20, extra = (pts(g) - o / 2) * c * (g.o20 ? 20 / o : 1);
    if (extra > 0) n += extra;
  });
  return Math.min(20, (n / d) * 20);
}

// Moyenne générale : moyenne des matières (coefficient de matière 1 par défaut)
export function generalAvg(subjects, coefs = {}, off = {}) {
  let w = 0, s = 0;
  subjects.forEach((x) => {
    if (off[x.name] || x.avg === null || x.avg === undefined) return;
    const c = coefs[x.name] ?? 1;
    w += c; s += x.avg * c;
  });
  return w ? s / w : null;
}

// Part de la moyenne affichée par Pronote, et ajoute l'écart entre le calcul simulé et le calcul réel
export function anchored(pronote, real, sim) {
  if (sim === null || sim === undefined) return null;
  if (pronote === null || pronote === undefined || real === null || real === undefined) return sim;
  return Math.max(0, Math.min(20, pronote + (sim - real)));
}
export const on20 = (v, outOf) => (v === null || v === undefined ? null : (v / (outOf || 20)) * 20);
