// 🎨 Moteur de dessin en pixels : personnage, objets et icônes, transformés en images PNG.
// Aucun module natif : l'image est fabriquée ici, puis affichée par <Image>.

/* ---------- PNG (couleurs indexées, compression simple) ---------- */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64(b) {
  const out = []; let i = 0;
  for (; i + 2 < b.length; i += 3) { const n = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2]; out.push(B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63]); }
  if (i < b.length) { const n = (b[i] << 16) | ((b[i + 1] || 0) << 8); out.push(B64[n >> 18] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : '=') + '='); }
  return out.join('');
}
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073];
const DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10];
function deflate(d, row) {
  const out = [0x78, 1]; let acc = 0, nb = 0;
  const put = (v, n) => { acc |= v << nb; nb += n; while (nb >= 8) { out.push(acc & 255); acc >>>= 8; nb -= 8; } };
  const huff = (v, n) => { let r = 0; for (let i = 0; i < n; i++) r |= ((v >> i) & 1) << (n - 1 - i); put(r, n); };
  const lit = (v) => (v < 144 ? huff(48 + v, 8) : v < 256 ? huff(256 + v, 9) : v < 280 ? huff(v - 256, 7) : huff(v - 88, 8));
  const len = (i, dist) => { if (i < dist) return 0; let n = 0; while (n < 258 && i + n < d.length && d[i + n] === d[i + n - dist]) n++; return n; };
  put(1, 1); put(1, 2);
  for (let i = 0; i < d.length;) {
    const a = len(i, row), b = a >= 258 ? 0 : len(i, 1), n = Math.max(a, b), dist = a >= b ? row : 1;
    if (n >= 3) {
      let k = LB.length - 1; while (LB[k] > n) k--;
      lit(257 + k); if (LX[k]) put(n - LB[k], LX[k]);
      let q = DB.length - 1; while (DB[q] > dist) q--;
      huff(q, 5); if (DX[q]) put(dist - DB[q], DX[q]);
      i += n;
    } else { lit(d[i]); i++; }
  }
  lit(256); if (nb) put(0, 8 - nb);
  let s1 = 1, s2 = 0; for (let i = 0; i < d.length; i++) { s1 = (s1 + d[i]) % 65521; s2 = (s2 + s1) % 65521; }
  return out.concat([s2 >> 8, s2 & 255, s1 >> 8, s1 & 255]);
}
// g : { w, h, px: tableau de couleurs '#RRGGBB' ou null } → adresse d'image, agrandie k fois
export function toPng(g, k = 8) {
  const pal = [null], idx = {}, W = g.w * k, H = g.h * k, raw = new Uint8Array((W + 1) * H);
  const cells = g.px.map((c) => { if (!c) return 0; if (idx[c] === undefined) { idx[c] = pal.length; pal.push(c); } return idx[c]; });
  for (let y = 0, o = 0; y < H; y++) { raw[o++] = 0; const r = Math.floor(y / k) * g.w; for (let x = 0; x < g.w; x++) { const v = cells[r + x]; for (let j = 0; j < k; j++) raw[o++] = v; } }
  const plte = []; pal.forEach((c) => { const n = c ? parseInt(c.slice(1), 16) : 0; plte.push((n >> 16) & 255, (n >> 8) & 255, n & 255); });
  const chunk = (t, d) => { const b = [...t].map((x) => x.charCodeAt(0)); for (let i = 0; i < d.length; i++) b.push(d[i]); return [...u32(d.length), ...b, ...u32(crc(b))]; };
  const bytes = [137, 80, 78, 71, 13, 10, 26, 10].concat(chunk('IHDR', [...u32(W), ...u32(H), 8, 3, 0, 0, 0]), chunk('PLTE', plte), chunk('tRNS', [0]), chunk('IDAT', deflate(raw, W + 1)), chunk('IEND', []));
  return 'data:image/png;base64,' + base64(bytes);
}

/* ---------- petite toile ---------- */
function board(w, h) {
  const px = new Array(w * h).fill(null);
  return { w, h, px, r(x, y, a, b, c) { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (i >= 0 && j >= 0 && i < w && j < h) px[j * w + i] = c || null; } };
}
function outline(g, col = '#1A1630') {
  const { w, h, px } = g, add = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!px[y * w + x] && ((x && px[y * w + x - 1]) || (x < w - 1 && px[y * w + x + 1]) || (y && px[(y - 1) * w + x]) || (y < h - 1 && px[(y + 1) * w + x]))) add.push(y * w + x);
  add.forEach((i) => { px[i] = col; }); return g;
}
const crop = (g, x, y, w, h) => { const o = board(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < g.w && Y < g.h) o.px[j * w + i] = g.px[Y * g.w + X]; } return o; };

/* ---------- le personnage ---------- */
export const SKIN = { a: ['#F8D6BD', '#E3AB8B', '#BC7C60'], b: ['#EBBB93', '#CF9468', '#9E6844'], c: ['#DBA274', '#BD7F54', '#8F5536'], d: ['#A86B45', '#87502F', '#5F351D'], e: ['#7E4D34', '#613824', '#412315'], f: ['#58352A', '#422419', '#2A150E'] };
export const HAIR = { noir: ['#262231', '#443D56', '#16131E'], brun: ['#4B2F24', '#6E4732', '#2E1B14'], chatain: ['#7D5233', '#A3714A', '#53331D'], blond: ['#DDB45C', '#F3D88E', '#A97F34'], roux: ['#B4572B', '#D9803F', '#7E3719'], bleu: ['#2F6FDB', '#6FA2F5', '#1E4C9E'], rose: ['#E0567A', '#F78FAB', '#A32F50'] };
export const TINT = { ambre: ['#F0A63A', '#FFC765', '#C67B1E'], rouge: ['#C23340', '#E25C62', '#8C1F2C'], bleu: ['#2F6FDB', '#5F97F0', '#1E4C9E'], vert: ['#2A9A7E', '#55C4A6', '#176B56'], violet: ['#7B4FD1', '#A07DEB', '#553199'], nuit: ['#35405F', '#4F5D85', '#222A42'], creme: ['#EFE6D4', '#FFFBF0', '#C7B99D'] };
const EYE = '#20182B';
// Couleurs d'origine des chapeaux et accessoires : [base, clair, foncé]
const HATC = { bonnet: ['#D8463C', '#F2766A', '#A32C28'], casquette: ['#2F6FDB', '#6FA2F5', '#1E4C9E'], beret: ['#23315E', '#4A5E9C', '#151F42'], casque: ['#4F46E5', '#7D76F2', '#3730A3'], bob: ['#D9CDB4', '#F1E8D5', '#AE9F80'], bandana: ['#D8463C', '#F2766A', '#A32C28'], cowboy: ['#9A6236', '#BD8250', '#6C4021'], sorcier: ['#5B3DB8', '#8B6BE8', '#3D2585'], fete: ['#E0567A', '#F78FAB', '#A32F50'], serretete: ['#E0567A', '#F78FAB', '#A32F50'] };
const NECKC = { echarpe: ['#D8463C', '#F2766A', '#A32C28'], cape: ['#C23340', '#E25C62', '#8C1F2C'], cravate: ['#2F6FDB', '#6FA2F5', '#1E4C9E'], noeud: ['#D8463C', '#F2766A', '#A32C28'], sac: ['#8C5A34', '#A97245', '#5F3A1F'] };
const CLEAR = ['bonnet', 'casquette', 'beret', 'capuche', 'bob', 'cowboy', 'sorcier', 'fete', 'hautforme'];

// mood : '' (calme), 'joie' (bras levés), 'clin' (yeux fermés)
export function avatar(s, mood) {
  const W = s.pet ? 44 : 28, g = board(W, 51), p = (x, y, w, h, c) => g.r(x + 2, y + 2, w, h, c);
  const SK = SKIN[s.peau] || SKIN.c, HR = HAIR[s.hair] || HAIR.brun, T = TINT[s.teinte] || TINT.ambre, joy = mood === 'joie', hat = CLEAR.includes(s.tete);
  const HT = TINT[s.tetec] || HATC[s.tete] || TINT.rouge, NT = TINT[s.couc] || NECKC[s.cou] || TINT.rouge, sad = mood === 'triste';
  if (s.cou === 'sac') { p(5, 22, 14, 11, NT[0]); p(18, 23, 1, 10, NT[2]); }
  if (s.cou === 'cape') { p(5, 21, 14, 3, NT[0]); p(3, 24, 18, 10, NT[0]); p(2, 32, 20, 9, NT[0]); p(2, 32, 1, 9, NT[1]); p(18, 24, 3, 9, NT[2]); p(19, 32, 3, 9, NT[2]); p(5, 41, 3, 1, NT[0]); p(16, 41, 4, 1, NT[2]); }
  if (s.cou === 'ailes') { [['#FFFFFF', '#E4E1F2', -1, 1], ['#E4E1F2', '#C3BEDC', 24, -1]].forEach(([a, b, x, d]) => { for (let i = 0; i < 6; i++) { const X = d > 0 ? x + (i > 3 ? i - 3 : 0) : x - (i > 3 ? i - 3 : 0) - 4; p(X, 17 + i * 2, 5, 2, i % 2 ? b : a); } }); }
  if (s.cou === 'guitare') { p(17, 9, 2, 14, '#6C4021'); p(16, 7, 4, 3, '#3A2114'); p(3, 26, 6, 9, '#C67B1E'); p(2, 28, 2, 6, '#F0A63A'); }
  if (s.base === 'long') { p(5, 8, 14, 15, HR[0]); p(5, 8, 2, 15, HR[1]); p(17, 9, 2, 14, HR[2]); p(4, 11, 1, 10, HR[0]); p(19, 11, 1, 10, HR[2]); }
  // jambes
  const J = TINT[s.basc] || { jean: ['#2E3A63', '#425086', '#1E2645'], cargo: ['#6C6A45', '#8A875C', '#4B4A2E'], jogging: ['#4A4A57', '#66667A', '#33333E'], clair: ['#D9CDB4', '#F1E8D5', '#AE9F80'], short: ['#2E3A63', '#425086', '#1E2645'], jupe: ['#8E2742', '#B33A58', '#651729'] }[s.bas] || ['#2E3A63', '#425086', '#1E2645'];
  p(7, 33, 10, 3, J[0]); p(7, 35, 4, 8, J[0]); p(13, 35, 4, 8, J[0]); p(7, 34, 1, 9, J[1]); p(13, 36, 1, 7, J[1]); p(10, 35, 1, 8, J[2]); p(16, 34, 1, 9, J[2]); p(11, 35, 2, 1, J[2]);
  if (s.bas === 'cargo') { p(6, 37, 2, 3, J[2]); p(16, 37, 2, 3, J[2]); }
  if (s.bas === 'jogging') { p(7, 35, 1, 8, '#F4F2EE'); p(16, 35, 1, 8, '#F4F2EE'); }
  if (s.bas === 'short' || s.bas === 'jupe') { [[7, 0], [13, 1]].forEach(([x, k]) => { p(x, 38, 4, 5, SK[k]); p(x + 3, 38, 1, 5, SK[k + 1]); }); p(11, 38, 2, 5, null); p(7, 41, 4, 2, '#F4F2EE'); p(13, 41, 4, 2, '#DAD7E6'); }
  if (s.bas === 'jupe') { p(6, 34, 12, 5, J[0]); p(5, 37, 14, 2, J[0]); [8, 11, 14, 17].forEach((x) => p(x, 34, 1, 5, J[2])); p(6, 34, 1, 5, J[1]); }
  const F = { baskets: ['#F4F2EE', '#D8463C', '#B9B6C4'], noires: ['#2A2638', '#F4F2EE', '#F4F2EE'], bleues: ['#2F6FDB', '#FFFFFF', '#F4F2EE'], dorees: ['#F2C14A', '#FFF3B8', '#C28E1F'] }[s.pied] || (s.pied === 'bottes' ? ['#7A4B2A', '#9C6A40', '#4B2C17'] : ['#F4F2EE', '#D8463C', '#B9B6C4']);
  if (s.pied === 'bottes') { p(6, 39, 5, 4, F[0]); p(13, 39, 5, 4, F[0]); p(6, 39, 5, 1, F[1]); p(13, 39, 5, 1, F[1]); }
  if (s.pied === 'montantes') { p(6, 40, 5, 3, '#D8463C'); p(13, 40, 5, 3, '#D8463C'); }
  [6, 13].forEach((x) => { p(x, 43, 5, 2, s.pied === 'montantes' ? '#D8463C' : F[0]); p(x + 2, 43, 3, 1, s.pied === 'montantes' ? '#F4F2EE' : F[1]); p(x, 45, 5, 1, s.pied === 'montantes' ? '#F4F2EE' : F[2]); });
  // bras et torse
  const h = s.haut, SL = h === 'varsity' || h === 'salopette' ? ['#F2E7D3', '#FFFFFF', '#CDBDA2'] : T, tee = h === 'tshirt' || h === 'maillot';
  if (joy) {
    [[2, 0], [19, 1]].forEach(([x, r]) => { p(x, 14, 3, 9, tee ? SK[r] : SL[r ? 2 : 0]); p(x, 14, 1, 8, tee ? SK[0] : SL[r ? 0 : 1]); if (tee) p(x, 20, 3, 3, T[r ? 2 : 0]); p(x, 11, 3, 3, SK[r]); });
    p(4, 22, 3, 3, SL[0]); p(17, 22, 3, 3, SL[2]);
  } else {
    p(4, 23, 3, 10, SL[0]); p(17, 23, 3, 10, SL[0]); p(5, 22, 2, 1, SL[0]); p(17, 22, 2, 1, SL[0]); p(4, 24, 1, 8, SL[1]); p(6, 25, 1, 8, SL[2]); p(19, 24, 1, 9, SL[2]);
    if (tee) { p(4, 27, 3, 6, SK[0]); p(17, 27, 3, 6, SK[1]); p(6, 27, 1, 6, SK[1]); }
    p(4, 33, 3, 2, SK[0]); p(17, 33, 3, 2, SK[1]);
  }
  p(7, 21, 10, 13, T[0]); p(7, 22, 1, 11, T[1]); p(8, 22, 1, 4, T[1]); p(15, 22, 2, 12, T[2]); p(7, 33, 10, 1, T[2]);
  if (h === 'tshirt') { p(10, 21, 4, 1, SK[1]); p(10, 25, 4, 4, T[1]); p(11, 26, 2, 2, T[2]); }
  if (h === 'hoodie') { p(8, 20, 8, 2, T[2]); p(7, 20, 2, 3, T[1]); p(15, 20, 2, 3, T[0]); p(10, 22, 1, 4, '#FFF6E6'); p(13, 22, 1, 3, '#FFF6E6'); p(9, 28, 6, 4, T[2]); p(9, 28, 6, 1, T[1]); if (!joy) { p(4, 32, 3, 1, T[2]); p(17, 32, 3, 1, T[2]); } }
  if (h === 'varsity') { p(8, 20, 8, 1, '#F2E7D3'); p(11, 21, 2, 12, T[2]); p(11, 23, 1, 1, '#FFFFFF'); p(11, 26, 1, 1, '#FFFFFF'); p(11, 29, 1, 1, '#FFFFFF'); p(14, 24, 2, 3, '#F2C14A'); p(7, 32, 10, 1, '#F2E7D3'); if (!joy) { p(4, 32, 3, 1, T[0]); p(17, 32, 3, 1, T[0]); } }
  if (h === 'doudoune') { [23, 26, 29, 32].forEach((y) => { p(7, y, 10, 1, T[2]); p(7, y + 1, 4, 1, T[1]); if (!joy) { p(4, y + 1, 3, 1, T[2]); p(17, y + 1, 3, 1, T[2]); } }); if (!joy) { p(3, 24, 1, 8, T[0]); p(20, 24, 1, 8, T[2]); } p(8, 19, 8, 3, T[0]); p(8, 19, 5, 1, T[1]); p(12, 21, 1, 13, T[2]); }
  if (h === 'long') { p(7, 33, 4, 8, T[0]); p(13, 33, 4, 8, T[0]); p(7, 33, 1, 8, T[1]); p(16, 33, 1, 8, T[2]); p(10, 33, 1, 7, T[2]); p(10, 20, 4, 5, '#E9E4F0'); p(8, 20, 2, 6, T[1]); p(14, 20, 2, 6, T[2]); p(10, 25, 1, 2, T[1]); p(11, 26, 1, 8, T[2]); p(13, 28, 1, 1, '#D9B65A'); p(13, 31, 1, 1, '#D9B65A'); }
  if (h === 'mariniere') { [23, 26, 29, 32].forEach((y) => { p(7, y, 10, 1, '#F7F5FB'); if (!joy) { p(4, y + 1, 3, 1, '#F7F5FB'); p(17, y + 1, 3, 1, '#D6D2E4'); } }); p(9, 20, 6, 1, T[2]); }
  if (h === 'cuir') { p(10, 21, 4, 13, '#EDEAF5'); p(8, 20, 2, 4, T[1]); p(14, 20, 2, 4, T[2]); p(9, 24, 1, 10, T[2]); p(14, 24, 1, 10, '#C9C6D8'); p(7, 33, 10, 1, T[2]); p(8, 29, 1, 2, '#C9C6D8'); p(15, 27, 1, 1, '#C9C6D8'); }
  if (h === 'maillot') { p(9, 20, 6, 1, '#FFFFFF'); p(11, 21, 2, 1, SK[1]); p(10, 24, 1, 6, '#FFFFFF'); p(9, 25, 1, 1, '#FFFFFF'); p(12, 24, 3, 6, '#FFFFFF'); p(13, 25, 1, 4, T[2]); p(7, 33, 10, 1, '#FFFFFF'); }
  if (h === 'salopette') { p(7, 21, 10, 5, '#F2E7D3'); p(15, 21, 2, 5, '#CDBDA2'); p(8, 21, 2, 6, T[0]); p(14, 21, 2, 6, T[2]); p(8, 26, 8, 8, T[0]); p(9, 26, 1, 1, '#F2C14A'); p(14, 26, 1, 1, '#F2C14A'); p(10, 28, 4, 3, T[1]); p(10, 28, 4, 1, T[2]); }
  if (h === 'costume') { p(10, 20, 4, 8, '#F7F5FB'); p(11, 21, 2, 1, '#A32C38'); p(11, 22, 2, 5, '#D8463C'); p(11, 27, 2, 1, '#A32C38'); p(8, 20, 2, 5, T[1]); p(9, 25, 1, 2, T[1]); p(14, 20, 2, 5, T[2]); p(14, 25, 1, 2, T[2]); p(11, 28, 1, 6, T[2]); p(13, 30, 1, 1, '#F2C14A'); p(15, 24, 1, 1, '#FFFFFF'); }
  if (s.cou === 'sac') { p(8, 21, 1, 9, NT[1]); p(15, 21, 1, 9, NT[2]); }
  // cou et tête
  p(10, 19, 4, 2, SK[1]);
  p(7, 8, 10, 11, SK[0]); p(7, 18, 1, 1, null); p(16, 18, 1, 1, null); p(15, 10, 2, 8, SK[1]); p(9, 18, 7, 1, SK[1]); p(6, 13, 1, 2, SK[0]); p(17, 13, 1, 2, SK[1]);
  p(8, 11, 3, 1, HR[2]); p(13, 11, 3, 1, HR[2]);
  if (joy) { p(8, 14, 1, 1, EYE); p(9, 13, 1, 1, EYE); p(10, 14, 1, 1, EYE); p(13, 14, 1, 1, EYE); p(14, 13, 1, 1, EYE); p(15, 14, 1, 1, EYE); p(10, 16, 4, 1, '#7A2B30'); p(11, 17, 2, 1, '#E9857E'); }
  else if (sad) { p(8, 11, 3, 1, SK[0]); p(13, 11, 3, 1, SK[0]); p(8, 12, 1, 1, HR[2]); p(9, 11, 2, 1, HR[2]); p(15, 12, 1, 1, HR[2]); p(13, 11, 2, 1, HR[2]); p(9, 14, 1, 2, EYE); p(14, 14, 1, 2, EYE); p(10, 17, 4, 1, SK[2]); p(9, 18, 1, 1, SK[2]); p(14, 18, 1, 1, SK[2]); p(8, 16, 1, 2, '#6FC8F2'); }
  else { if (mood === 'clin') { p(8, 14, 3, 1, SK[2]); p(13, 14, 3, 1, SK[2]); } else { p(9, 13, 1, 2, EYE); p(14, 13, 1, 2, EYE); p(8, 13, 1, 1, '#FFFFFF'); p(13, 13, 1, 1, '#FFFFFF'); } p(11, 17, 2, 1, SK[2]); }
  p(12, 15, 1, 1, SK[1]);
  // cheveux
  if (s.base === 'court') { p(7, 5, 10, 4, HR[0]); p(6, 6, 1, 7, HR[0]); p(17, 6, 1, 6, HR[2]); p(8, 4, 8, 1, HR[0]); p(8, 9, 5, 1, HR[0]); p(9, 10, 2, 1, HR[0]); p(15, 9, 2, 2, HR[2]); p(9, 5, 4, 1, HR[1]); p(8, 6, 2, 1, HR[1]); p(12, 7, 3, 1, HR[1]); p(14, 3, 2, 1, HR[0]); }
  if (s.base === 'degrade') { p(8, 5, 8, 3, HR[0]); p(7, 6, 10, 2, HR[0]); p(9, 4, 6, 1, HR[0]); p(9, 5, 4, 1, HR[1]); p(7, 8, 1, 3, HR[2]); p(16, 8, 1, 3, HR[2]); p(8, 8, 8, 1, HR[2]); }
  if (s.base === 'boucle') { p(6, 3, 12, 6, HR[0]); p(5, 5, 2, 8, HR[0]); p(17, 5, 2, 8, HR[2]); p(4, 7, 1, 4, HR[0]); p(19, 7, 1, 4, HR[2]); p(8, 2, 8, 1, HR[0]); p(7, 9, 3, 1, HR[0]); p(12, 9, 2, 1, HR[0]); p(15, 9, 2, 2, HR[2]); [[7, 4], [10, 3], [13, 4], [6, 7], [9, 6], [12, 6], [15, 6], [5, 9], [8, 8], [11, 8]].forEach((a) => p(a[0], a[1], 1, 1, HR[1])); [[9, 5], [12, 5], [15, 4], [17, 8], [14, 8], [18, 10]].forEach((a) => p(a[0], a[1], 1, 1, HR[2])); }
  if (s.base === 'long') { p(7, 4, 10, 4, HR[0]); p(6, 6, 1, 12, HR[0]); p(17, 6, 1, 12, HR[2]); p(7, 8, 3, 3, HR[0]); p(7, 11, 1, 4, HR[0]); p(14, 8, 3, 2, HR[0]); p(16, 10, 1, 5, HR[2]); p(8, 5, 5, 1, HR[1]); p(7, 6, 2, 1, HR[1]); p(6, 9, 1, 5, HR[1]); }
  if (s.base === 'chignon') { p(7, 5, 10, 4, HR[0]); p(6, 7, 1, 5, HR[0]); p(17, 7, 1, 5, HR[2]); p(8, 9, 2, 1, HR[0]); p(14, 9, 3, 1, HR[2]); if (!hat) { p(10, 0, 4, 4, HR[0]); p(9, 1, 6, 2, HR[0]); p(10, 1, 2, 1, HR[1]); p(10, 4, 4, 1, '#E0567A'); } p(8, 6, 4, 1, HR[1]); }
  if (s.base === 'tresses') { p(7, 4, 10, 4, HR[0]); p(6, 6, 1, 6, HR[0]); p(17, 6, 1, 6, HR[2]); p(7, 8, 4, 1, HR[0]); p(13, 8, 4, 1, HR[0]); p(12, 4, 1, 4, HR[2]); p(8, 5, 3, 1, HR[1]); [12, 15, 18, 21, 24].forEach((y, i) => { p(5, y, 2, 2, HR[0]); p(5, y, 1, 1, HR[1]); p(5, y + 2, 2, 1, HR[2]); p(17, y, 2, 2, HR[0]); p(17, y + 2, 2, 1, HR[2]); if (i === 4) { p(5, y + 1, 2, 1, T[1]); p(17, y + 1, 2, 1, T[1]); } }); }
  // chapeaux
  if (hat) for (let y = -2; y < 8; y++) for (let x = -2; x < 22; x++) p(x, y, 1, 1, joy && y >= 9 ? undefined : null);
  if (s.tete === 'bonnet') { p(7, 3, 10, 5, HT[0]); p(8, 2, 8, 1, HT[0]); p(6, 5, 1, 3, HT[0]); p(17, 5, 1, 3, HT[2]); p(15, 3, 2, 5, HT[2]); p(8, 3, 3, 2, HT[1]); p(6, 7, 12, 3, '#F2E7D3'); [7, 9, 11, 13, 15, 17].forEach((x) => p(x, 7, 1, 3, '#CDBDA2')); }
  if (s.tete === 'casquette') { p(7, 4, 10, 4, HT[0]); p(8, 3, 8, 1, HT[0]); p(15, 4, 2, 4, HT[2]); p(8, 4, 4, 1, HT[1]); p(4, 8, 10, 1, HT[2]); p(3, 9, 9, 1, HT[2]); p(9, 5, 3, 2, '#FFFFFF'); }
  if (s.tete === 'beret') { p(6, 4, 12, 3, HT[0]); p(5, 5, 4, 3, HT[0]); p(8, 3, 9, 1, HT[0]); p(7, 7, 11, 1, HT[2]); p(16, 4, 3, 3, HT[2]); p(8, 4, 4, 1, HT[1]); p(12, 1, 1, 2, HT[0]); }
  if (s.tete === 'capuche') { p(6, 4, 12, 4, T[0]); p(8, 3, 8, 1, T[0]); p(5, 6, 2, 14, T[0]); p(17, 6, 2, 14, T[2]); p(8, 4, 5, 1, T[1]); p(5, 7, 1, 11, T[1]); p(7, 8, 10, 1, T[2]); p(6, 19, 2, 2, T[2]); p(16, 19, 2, 2, T[2]); }
  if (s.tete === 'couronne') { const y = s.base === 'boucle' ? 1 : 3; p(7, y, 10, 2, '#F2C14A'); [7, 11, 12, 16].forEach((x) => p(x, y - 2, 1, 2, '#F2C14A')); p(9, y - 1, 1, 1, '#F2C14A'); p(14, y - 1, 1, 1, '#F2C14A'); p(7, y + 1, 10, 1, '#C28E1F'); p(9, y, 1, 1, '#D8463C'); p(14, y, 1, 1, '#2F6FDB'); p(8, y, 1, 1, '#FFF0B8'); }
  if (s.tete === 'casque') { const y = s.base === 'boucle' ? 1 : s.base === 'degrade' ? 3 : 3; p(7, y, 10, 1, '#EDEBF5'); p(6, y + 1, 1, 9 - y + 2, '#EDEBF5'); p(17, y + 1, 1, 9 - y + 2, '#B5B1C8'); p(4, 11, 3, 6, '#EDEBF5'); p(4, 12, 1, 4, HT[0]); p(17, 11, 3, 6, '#CFCBDD'); p(19, 12, 1, 4, HT[0]); }
  if (s.tete === 'bob') { p(8, 3, 8, 1, HT[0]); p(7, 4, 10, 4, HT[0]); p(8, 4, 3, 2, HT[1]); p(15, 4, 2, 4, HT[2]); p(5, 8, 14, 2, HT[0]); p(4, 9, 16, 1, HT[2]); p(7, 7, 10, 1, HT[2]); }
  if (s.tete === 'cowboy') { p(8, 1, 3, 2, HT[0]); p(13, 1, 3, 2, HT[0]); p(8, 2, 8, 5, HT[0]); p(9, 2, 2, 3, HT[1]); p(14, 3, 2, 4, HT[2]); p(8, 6, 8, 1, '#F2C14A'); p(3, 7, 18, 2, HT[0]); p(2, 6, 2, 2, HT[0]); p(20, 6, 2, 2, HT[2]); p(4, 8, 16, 1, HT[2]); }
  if (s.tete === 'sorcier') { p(12, -2, 3, 2, HT[0]); p(11, 0, 4, 2, HT[0]); p(9, 2, 6, 3, HT[0]); p(8, 5, 8, 2, HT[0]); p(10, 2, 1, 4, HT[1]); p(14, 1, 1, 6, HT[2]); p(12, 3, 1, 1, '#FFD25A'); p(8, 6, 8, 1, '#FFD25A'); p(4, 7, 16, 2, HT[0]); p(4, 8, 16, 1, HT[2]); }
  if (s.tete === 'fete') { p(11, -2, 2, 2, '#FFD25A'); p(11, 0, 2, 2, HT[0]); p(10, 2, 4, 2, HT[0]); p(9, 4, 6, 2, HT[0]); p(8, 6, 8, 2, HT[0]); p(11, 2, 1, 1, '#FFFFFF'); p(13, 4, 1, 1, '#FFD25A'); p(9, 6, 1, 1, '#6FE3F2'); p(12, 6, 1, 1, '#FFFFFF'); p(15, 6, 1, 2, HT[2]); p(7, 7, 10, 1, HR[0]); }
  if (s.tete === 'hautforme') { p(8, -1, 8, 8, '#2A2638'); p(9, -1, 2, 7, '#4A4560'); p(8, 5, 8, 2, '#C23340'); p(5, 7, 14, 1, '#2A2638'); p(5, 8, 14, 1, '#16131E'); }
  if (s.tete === 'bandana') { p(6, 7, 12, 3, HT[0]); p(6, 7, 12, 1, HT[1]); p(16, 8, 2, 2, HT[2]); p(18, 8, 2, 2, HT[0]); p(19, 10, 2, 3, HT[2]); [8, 11, 14].forEach((x) => p(x, 8, 1, 1, '#FFFFFF')); }
  if (s.tete === 'serretete') { const y = s.base === 'boucle' ? 1 : 3; p(7, y, 10, 1, HT[0]); p(6, y + 1, 1, 4, HT[0]); p(17, y + 1, 1, 4, HT[2]); p(6, y - 3, 3, 3, HT[0]); p(15, y - 3, 3, 3, HT[0]); p(7, y - 2, 1, 2, HT[1]); p(16, y - 2, 1, 2, HT[1]); p(6, y - 3, 1, 1, null); p(17, y - 3, 1, 1, null); }
  if (s.tete === 'fleurs') { const y = s.base === 'boucle' ? 2 : 4; p(6, y + 1, 12, 1, '#3F8F55'); [[6, '#F78FAB'], [9, '#FFD25A'], [12, '#FFFFFF'], [15, '#F78FAB']].forEach(([x, c]) => { p(x, y, 3, 2, c); p(x + 1, y - 1, 1, 4, c); p(x + 1, y, 1, 1, '#E0851B'); }); }
  if (s.tete === 'aureole') { p(8, -2, 8, 1, '#FFE27A'); p(7, -1, 2, 1, '#FFE27A'); p(15, -1, 2, 1, '#E0A92F'); p(8, 0, 8, 1, '#E0A92F'); }
  if (s.tete === 'viking') { p(7, 3, 10, 5, '#B9BCCB'); p(8, 2, 8, 1, '#B9BCCB'); p(8, 3, 3, 2, '#E4E6F0'); p(15, 3, 2, 5, '#868AA0'); p(6, 7, 12, 2, '#C28E1F'); p(11, 2, 2, 6, '#C28E1F'); p(4, 4, 3, 2, '#F6E9D0'); p(3, 1, 2, 4, '#F6E9D0'); p(17, 4, 3, 2, '#D9C49A'); p(19, 1, 2, 4, '#D9C49A'); }
  if (s.tete === 'laurier') { const y = s.base === 'boucle' ? 3 : 5; [[6, 3], [7, 1], [9, 0], [14, 0], [16, 1], [17, 3]].forEach(([x, d], i) => { p(x, y + d, 2, 2, i % 2 ? '#3FBF8A' : '#F2C14A'); }); p(11, y, 1, 1, '#F2C14A'); }
  if (s.yeux === 'rondes') { [7, 13].forEach((x) => { p(x, 12, 4, 1, '#C99A3B'); p(x, 15, 4, 1, '#C99A3B'); p(x, 13, 1, 2, '#C99A3B'); p(x + 3, 13, 1, 2, '#C99A3B'); }); p(11, 13, 2, 1, '#C99A3B'); }
  if (s.yeux === 'carrees') { [7, 13].forEach((x) => { p(x, 12, 4, 1, '#2A2438'); p(x, 15, 4, 1, '#2A2438'); p(x, 13, 1, 2, '#2A2438'); p(x + 3, 13, 1, 2, '#2A2438'); }); p(11, 12, 2, 1, '#2A2438'); }
  if (s.yeux === 'noires') { p(7, 12, 10, 1, '#17152E'); p(7, 13, 4, 2, '#17152E'); p(13, 13, 4, 2, '#17152E'); p(8, 13, 1, 1, '#7C78B8'); p(14, 13, 1, 1, '#7C78B8'); }
  if (s.yeux === '3d') { p(6, 12, 12, 1, '#F4F2EE'); p(7, 13, 4, 2, '#D8463C'); p(13, 13, 4, 2, '#2BB3D0'); p(11, 13, 2, 1, '#F4F2EE'); p(7, 15, 4, 1, '#F4F2EE'); p(13, 15, 4, 1, '#F4F2EE'); }
  if (s.yeux === 'coeur') { [7, 13].forEach((x) => { p(x, 12, 1, 2, '#E0567A'); p(x + 1, 13, 2, 2, '#E0567A'); p(x + 3, 12, 1, 2, '#E0567A'); p(x + 1, 12, 2, 1, '#F78FAB'); p(x + 1, 15, 2, 1, '#A32F50'); }); p(11, 13, 2, 1, '#A32F50'); }
  if (s.yeux === 'ski') { p(6, 11, 12, 1, '#2A2638'); p(6, 12, 12, 4, '#F0851B'); p(8, 12, 3, 1, '#FFD25A'); p(7, 13, 2, 1, '#FFD25A'); p(14, 13, 3, 3, '#D0447A'); p(6, 16, 12, 1, '#2A2638'); }
  if (s.yeux === 'monocle') { p(13, 12, 4, 1, '#F2C14A'); p(13, 15, 4, 1, '#F2C14A'); p(13, 13, 1, 2, '#F2C14A'); p(16, 13, 1, 2, '#F2C14A'); p(17, 15, 1, 5, '#C28E1F'); }
  if (s.yeux === 'pirate') { p(7, 10, 11, 1, '#17152E'); p(12, 12, 5, 4, '#17152E'); p(13, 11, 3, 1, '#17152E'); }
  if (s.cou === 'guitare') { for (let i = 0; i < 10; i++) p(7 + i, 31 - i, 1, 2, '#3A2114'); }
  if (s.cou === 'cape') { p(7, 20, 10, 2, NT[0]); p(11, 21, 2, 2, '#F2C14A'); }
  if (s.cou === 'cravate') { p(10, 20, 4, 1, '#F7F5FB'); p(11, 21, 2, 1, NT[2]); p(11, 22, 2, 7, NT[0]); p(12, 22, 1, 7, NT[2]); p(11, 24, 1, 1, NT[1]); p(11, 29, 2, 1, NT[2]); }
  if (s.cou === 'noeud') { p(8, 20, 3, 3, NT[0]); p(13, 20, 3, 3, NT[2]); p(11, 21, 2, 1, NT[1]); }
  if (s.cou === 'collier') { p(9, 21, 1, 2, '#F2C14A'); p(10, 23, 1, 1, '#F2C14A'); p(14, 21, 1, 2, '#C28E1F'); p(13, 23, 1, 1, '#C28E1F'); p(11, 24, 2, 2, '#6FE3F2'); p(12, 25, 1, 1, '#2BB3D0'); }
  if (s.cou === 'echarpe') { p(7, 19, 10, 3, NT[0]); p(7, 19, 10, 1, NT[1]); p(15, 20, 2, 2, NT[2]); p(13, 22, 3, 7, NT[0]); p(15, 22, 1, 7, NT[2]); p(13, 27, 3, 1, '#F2E7D3'); }
  if (s.cou === 'medaille') { p(9, 21, 1, 3, '#2F6FDB'); p(10, 23, 1, 2, '#2F6FDB'); p(14, 21, 1, 3, '#2F6FDB'); p(13, 23, 1, 2, '#2F6FDB'); p(11, 25, 2, 3, '#F2C14A'); p(10, 26, 4, 1, '#F2C14A'); p(11, 26, 1, 1, '#FFF0B8'); }
  // objet tenu dans la main droite
  const m = (x, y, w, hh, c) => p(x + 18, y + (joy ? 4 : 28), w, hh, c);
  if (s.main === 'livre') { m(0, 2, 6, 7, '#2A9A7E'); m(0, 2, 1, 7, '#176B56'); m(5, 3, 1, 5, '#F6E9D0'); m(2, 4, 2, 1, '#F2C14A'); }
  if (s.main === 'manette') { m(-1, 4, 7, 4, '#3A3750'); m(-1, 7, 2, 2, '#3A3750'); m(4, 7, 2, 2, '#25233A'); m(0, 5, 1, 1, '#FFFFFF'); m(3, 5, 1, 1, '#D8463C'); m(4, 6, 1, 1, '#6FE3F2'); }
  if (s.main === 'ballon') { m(0, 3, 6, 6, '#E0851B'); m(1, 2, 4, 8, '#E0851B'); m(3, 2, 1, 8, '#8A4A12'); m(0, 5, 6, 1, '#8A4A12'); m(1, 3, 1, 1, '#FFC765'); }
  if (s.main === 'boisson') { m(1, 2, 4, 7, '#F4F2EE'); m(1, 4, 4, 3, '#D0447A'); m(0, 1, 6, 1, '#C9C6D8'); m(3, -2, 1, 3, '#D8463C'); }
  if (s.main === 'epee') { m(1, -10, 2, 14, '#E4E6F0'); m(2, -10, 1, 14, '#A9ADC2'); m(1, -11, 1, 1, '#FFFFFF'); m(-1, 4, 6, 1, '#F2C14A'); m(1, 5, 2, 3, '#8A5130'); }
  if (s.main === 'baguette') { m(1, -4, 1, 10, '#6C4021'); m(0, -7, 3, 3, '#FFD25A'); m(1, -8, 1, 5, '#FFD25A'); m(-1, -6, 5, 1, '#FFD25A'); m(1, -6, 1, 1, '#FFFFFF'); }
  if (s.main === 'fanion') { m(1, -12, 1, 19, '#8A5130'); m(2, -12, 4, 6, '#D8463C'); m(2, -12, 4, 1, '#F2766A'); m(5, -9, 1, 2, null); }
  if (s.main === 'trophee') { m(0, -1, 6, 4, '#F2C14A'); m(1, 3, 4, 2, '#F2C14A'); m(2, 5, 2, 2, '#C28E1F'); m(1, 7, 4, 2, '#8A5130'); m(4, -1, 2, 4, '#C28E1F'); m(1, 0, 1, 2, '#FFF3B8'); }
  if (s.main && !joy) p(17, 33, 2, 2, SK[1]);
  if (s.main && joy) p(19, 11, 2, 2, SK[1]);
  // compagnon
  const q = (x, y, w, hh, c) => p(x + 25, y + (joy ? 28 : 31), w, hh, c);
  if (s.pet === 'chat') { const k = ['#3A3750', '#5A5675', '#25233A']; q(3, 6, 8, 9, k[0]); q(2, 1, 9, 7, k[0]); q(2, -1, 2, 2, k[0]); q(9, -1, 2, 2, k[0]); q(3, 0, 1, 1, '#E59AA8'); q(9, 0, 1, 1, '#E59AA8'); q(9, 7, 2, 8, k[2]); q(3, 2, 3, 1, k[1]); q(3, 4, 2, 2, '#B5E36A'); q(8, 4, 2, 2, '#B5E36A'); q(4, 4, 1, 2, EYE); q(8, 4, 1, 2, EYE); q(6, 6, 1, 1, '#E59AA8'); q(4, 9, 3, 5, '#EDEAF5'); q(11, 12, 3, 2, k[0]); q(13, 8, 1, 5, k[0]); q(3, 14, 3, 1, '#EDEAF5'); q(7, 14, 3, 1, '#C9C4DA'); }
  if (s.pet === 'renard') { q(3, 6, 7, 9, '#E2692B'); q(2, 1, 9, 6, '#E2692B'); q(2, -2, 2, 3, '#E2692B'); q(9, -2, 2, 3, '#E2692B'); q(2, -2, 1, 1, '#3A1B14'); q(10, -2, 1, 1, '#3A1B14'); q(2, 5, 3, 2, '#FFF1DF'); q(8, 5, 3, 2, '#FFF1DF'); q(5, 6, 3, 2, '#FFF1DF'); q(4, 3, 1, 2, EYE); q(8, 3, 1, 2, EYE); q(6, 6, 1, 1, EYE); q(5, 8, 3, 5, '#FFF1DF'); q(9, 8, 1, 7, '#B84A18'); q(10, 9, 4, 5, '#E2692B'); q(12, 7, 2, 3, '#FFF1DF'); q(3, 14, 2, 1, '#3A1B14'); q(7, 14, 2, 1, '#3A1B14'); }
  if (s.pet === 'hibou') { q(2, 1, 9, 13, '#8A6242'); q(3, 0, 7, 1, '#8A6242'); q(2, -1, 1, 2, '#8A6242'); q(10, -1, 1, 2, '#8A6242'); q(9, 3, 2, 11, '#674529'); q(3, 2, 3, 4, '#F6E9D0'); q(7, 2, 3, 4, '#F6E9D0'); q(4, 3, 2, 2, EYE); q(7, 3, 2, 2, EYE); q(4, 3, 1, 1, '#FFFFFF'); q(7, 3, 1, 1, '#FFFFFF'); q(6, 5, 1, 2, '#F0A63A'); q(4, 8, 5, 5, '#E3CBA2'); [[5, 9], [7, 9], [6, 11], [4, 11], [8, 11]].forEach((a) => q(a[0], a[1], 1, 1, '#8A6242')); q(1, 5, 1, 7, '#674529'); q(4, 14, 2, 1, '#F0A63A'); q(7, 14, 2, 1, '#F0A63A'); }
  if (s.pet === 'chien') { q(3, 6, 8, 9, '#D9A25F'); q(2, 0, 9, 7, '#D9A25F'); q(1, 1, 2, 6, '#8A5A2C'); q(10, 1, 2, 6, '#8A5A2C'); q(4, 4, 5, 3, '#F6E3C2'); q(4, 2, 1, 2, EYE); q(8, 2, 1, 2, EYE); q(6, 4, 1, 1, EYE); q(6, 6, 1, 1, '#E0567A'); q(4, 7, 5, 1, '#D8463C'); q(6, 8, 1, 1, '#F2C14A'); q(5, 9, 3, 5, '#F6E3C2'); q(10, 7, 1, 8, '#B47F3E'); q(12, 7, 1, 4, '#D9A25F'); q(11, 10, 1, 2, '#D9A25F'); q(3, 14, 3, 1, '#F6E3C2'); q(7, 14, 3, 1, '#F6E3C2'); }
  if (s.pet === 'lapin') { q(3, -5, 2, 6, '#F4F2EE'); q(8, -5, 2, 6, '#F4F2EE'); q(4, -4, 1, 4, '#F5B8C4'); q(8, -4, 1, 4, '#F5B8C4'); q(2, 1, 9, 6, '#F4F2EE'); q(3, 7, 8, 8, '#F4F2EE'); q(4, 3, 1, 2, EYE); q(8, 3, 1, 2, EYE); q(6, 5, 1, 1, '#E0567A'); q(9, 8, 2, 7, '#D3CFE0'); q(11, 11, 2, 3, '#FFFFFF'); q(3, 14, 3, 1, '#D3CFE0'); }
  if (s.pet === 'pingouin') { q(3, 0, 7, 14, '#2B2F4A'); q(2, 4, 9, 9, '#2B2F4A'); q(4, 2, 5, 3, '#F4F2EE'); q(4, 6, 5, 7, '#F4F2EE'); q(5, 3, 1, 1, EYE); q(7, 3, 1, 1, EYE); q(6, 4, 1, 1, '#F0A63A'); q(1, 6, 1, 5, '#1B1E33'); q(11, 6, 1, 5, '#1B1E33'); q(3, 14, 3, 1, '#F0A63A'); q(7, 14, 3, 1, '#F0A63A'); }
  if (s.pet === 'canard') { q(3, 2, 5, 5, '#FFD25A'); q(4, 1, 3, 1, '#FFD25A'); q(1, 4, 2, 2, '#F0851B'); q(4, 3, 1, 2, EYE); q(3, 8, 9, 5, '#FFD25A'); q(5, 7, 5, 1, '#FFD25A'); q(11, 6, 2, 3, '#FFD25A'); q(6, 9, 4, 2, '#E0A92F'); q(4, 13, 7, 1, '#E0A92F'); q(5, 14, 2, 1, '#F0851B'); q(8, 14, 2, 1, '#F0851B'); }
  if (s.pet === 'robot') { q(6, -3, 1, 3, '#868AA0'); q(5, -4, 3, 1, '#D8463C'); q(2, 0, 9, 7, '#C9CCDA'); q(9, 0, 2, 7, '#9A9EB4'); q(3, 2, 7, 3, '#1A1630'); q(4, 3, 1, 1, '#6FE3F2'); q(8, 3, 1, 1, '#6FE3F2'); q(3, 8, 7, 5, '#C9CCDA'); q(5, 9, 3, 2, '#4F46E5'); q(1, 8, 1, 4, '#868AA0'); q(11, 8, 1, 4, '#868AA0'); q(3, 13, 2, 2, '#868AA0'); q(8, 13, 2, 2, '#868AA0'); }
  if (s.pet === 'dragon') { q(3, 6, 7, 8, '#3FBF8A'); q(2, 0, 8, 6, '#3FBF8A'); q(1, 3, 3, 3, '#3FBF8A'); q(3, -2, 1, 2, '#F6E9D0'); q(8, -2, 1, 2, '#F6E9D0'); q(4, 2, 1, 2, EYE); q(7, 2, 1, 2, EYE); q(4, 8, 3, 6, '#C7F0D8'); q(10, 3, 4, 2, '#1F8A60'); q(9, 5, 4, 3, '#1F8A60'); q(10, 11, 4, 2, '#3FBF8A'); q(13, 9, 1, 2, '#F0851B'); q(3, 14, 2, 1, '#1F8A60'); q(7, 14, 2, 1, '#1F8A60'); }
  if (s.pet === 'fantome') { q(3, 0, 7, 13, '#EDEAF8'); q(2, 2, 9, 9, '#EDEAF8'); q(9, 3, 2, 8, '#C9C3E6'); q(4, 4, 1, 2, EYE); q(8, 4, 1, 2, EYE); q(5, 7, 3, 2, EYE); q(3, 6, 1, 1, '#F5B8C4'); q(9, 6, 1, 1, '#F5B8C4'); q(2, 11, 2, 2, '#EDEAF8'); q(6, 13, 2, 1, '#EDEAF8'); q(4, 12, 1, 2, null); q(8, 12, 1, 2, null); }
  return outline(g);
}
export const head = (g) => crop(g, 0, 0, 28, 25);
export const body = (g) => crop(g, 2, 18, 24, 21);
export const petOnly = (g) => crop(g, 25, 25, 19, 25);
export const hand = (g) => crop(g, 8, 17, 20, 26);
export const legs = (g) => crop(g, 2, 30, 24, 21);

/* ---------- objets et icônes : une lettre = une couleur ---------- */
const PAL = { k: '#1A1630', w: '#FFFFFF', r: '#D8463C', o: '#FF8A1F', y: '#FFD25A', l: '#FFF3B8', c: '#6FE3F2', b: '#2BB3D0', t: '#17809C', i: '#BFEBFF', j: '#7CC9F5', g: '#F2C14A', h: '#C28E1F', n: '#8A5130', m: '#B0703F', d: '#5E3218', v: '#8B6BE8', u: '#5B3DB8', e: '#3FBF8A', f: '#1F8A60', s: '#C9C6D8', p: '#E0567A', a: '#EDEAF5' };
const SP = {
  flame: ['......oo......', '.....ooo......', '.....oooo.....', '....ooooo..o..', '...oooroooo...', '..ooooooooooo.', '..ooyooooyooo.', '.oooyyooyyooo.', '.ooyyyyyyyyoo.', '.ooyyylyyyyoo.', '.ooyylllyyyoo.', '.ooyyllllyyoo.', '..ooylllllyo..', '...oolllloo...', '....oooooo....'],
  gem: ['...cccccccc...', '..icccccccbb..', '.iiicccccbbbb.', 'iiiiccccbbbbbb', '.wiicccccbbtt.', '.iwiccccbbbt..', '..iiccccbbtt..', '...icccbbtt...', '....iccbbt....', '.....icbt.....', '......ct......'],
  ice: ['..iiiiiiiiii..', '.iwwiiiiiijji.', 'iwwiiiiiijjjj.', 'iwiiiiiiijjjjj', 'iiiiiiiiijjjjj', 'iiiwiiiiijjjjj', 'iiiiiiiiijjjjj', 'iiiiiiwiijjjjj', 'iiiiiiiiijjjj.', '.jjjjjjjjjjj..', '..jjjjjjjjj...'],
  coin: ['....gggggg....', '..ggllllgggg..', '.gglggggggghg.', '.glgggggggghh.', 'gglgdgdgdddghh', 'gglgdgdgggdghh', 'gglggdggdddghh', 'gglgdgdgdgghhh', 'gglgdgdgdddghh', '.glgggggggghh.', '.gggggggggghh.', '..gghhhhhhhh..', '....hhhhhh....'],
  star: ['......gg......', '......gg......', '.....glgg.....', '.....glgg.....', 'gggggglggggggh', '.gllllllggggh.', '..gglllggggh..', '...gglggggh...', '...gggggggh...', '..ggggggggghh.', '..gggghhggghh.', '.gggh....hhhh.', '.gh........hh.'],
  medal: ['.rrr......bbb.', '.rrrr....bbbb.', '..rrrr..bbbb..', '...rrrrbbbb...', '....rrrbbb....', '....gggggg....', '...glllgggh...', '..gllgggggghh.', '..glggwwggghh.', '..glgwwwwgghh.', '..ggggwwggghh.', '..gggggggghhh.', '...gggggghhh..', '....hhhhhh....'],
  check: ['....eeeeee....', '..eeeeeeeeee..', '.eeeeeeeeeeef.', '.eeeeeeeeweef.', 'eeeeeeeewwweff', 'eeweeeewwweeff', 'ewwweewwweeeff', 'eewwwwwweeeeff', '.eewwwweeeeff.', '.eeewweeeeeff.', '..eeeeeeefff..', '....ffffff....'],
  chest: ['ggmmmmmmmmmmmmmmmmmmgg', 'ggnnnnnnnnnnnnnnnnnngg', 'ggnnnnnnnnnnnnnnnnnngh', 'gmmmmmmmmggggmmmmmmmgh', 'gnnnnnnnnggggnnnnnnngh', 'ghnnnnnnnhkkhnnnnnnnhh', 'ghmmmmmmmhkkhmmmmmmmhh', 'ghnnnnnnnnhhnnnnnnnnhh', 'ghdddddddddddddddddddh', 'hhhhhhhhhhhhhhhhhhhhhh'],
  lid: ['...ggmmmmmmmmmmmmgg...', '..ggmmmmmmmmmmmmmmgg..', '.ggmmllmmmmmmmmmmmmgg.', '.ggnnnnnnnnnnnnnnnngg.', 'ggmmmmmmmmmmmmmmmmmmgg', 'ggnnnnnnnnggggnnnnnngh', 'gggggggggggggggggggggh', 'hhhhhhhhhhggggghhhhhhh'],
  home: ['.......ww.......', '......wwww......', '.....wwwwww.....', '....wwwwwwww....', '...wwwwwwwwww...', '..wwwwwwwwwwww..', '.wwwwwwwwwwwwww.', '...wwwwwwwwww...', '...wwwwwwwwww...', '...wwww..wwww...', '...wwww..wwww...', '...wwww..wwww...', '...wwww..wwww...'],
  book: ['.wwww......wwww.', 'wwwwwww..wwwwwww', 'wwwwwww..wwwwwww', 'w....ww..ww....w', 'wwwwwww..wwwwwww', 'w....ww..ww....w', 'wwwwwww..wwwwwww', 'w....ww..ww....w', 'wwwwwww..wwwwwww', 'wwwwwww..wwwwwww', '...wwww..wwww...', '......wwww......'],
  flag: ['.ww.............', '.wwwwww....www..', '.wwwwwwwwwwwww..', '.wwwwwwwwwwwww..', '.wwwwwwwwwwwww..', '.wwwwwwwwwwwww..', '.wwwwwwwwwwwww..', '.ww...wwwwwww...', '.ww.............', '.ww.............', '.ww.............', '.ww.............', '.ww.............'],
  cal: ['...ww......ww...', '...ww......ww...', '.wwwwwwwwwwwwww.', '.wwwwwwwwwwwwww.', '.w............w.', '.w.ww..ww..ww.w.', '.w.ww..ww..ww.w.', '.w............w.', '.w.ww..ww..ww.w.', '.w.ww..ww..ww.w.', '.w............w.', '.wwwwwwwwwwwwww.'],
  me: ['.....wwwwww.....', '....wwwwwwww....', '....wwwwwwww....', '....w.wwww.w....', '....wwwwwwww....', '....www..www....', '.....wwwwww.....', '................', '...wwwwwwwwww...', '..wwwwwwwwwwww..', '..wwwwwwwwwwww..', '..wwwwwwwwwwww..'],
};
// Autres couleurs des objets rétro : on remplace les lettres de la palette
export const VAR = {
  flamme: { '': {}, bleue: { o: '#2F6FDB', y: '#6FE3F2', l: '#EAFBFF', r: '#1E4C9E' }, verte: { o: '#1F8A60', y: '#7BE08A', l: '#F1FFD6', r: '#0F5B43' }, violette: { o: '#7B4FD1', y: '#D59BFF', l: '#FBEBFF', r: '#553199' }, rose: { o: '#E0567A', y: '#FFB3C7', l: '#FFF1F4', r: '#A32F50' } },
  gemme: { '': {}, rubis: { i: '#FFC2C2', c: '#F0525F', b: '#C22A3E', t: '#8C1528', w: '#FFFFFF' }, emeraude: { i: '#C9FBD9', c: '#3FD08A', b: '#1F9A62', t: '#0F6A42' }, amethyste: { i: '#E9D5FF', c: '#A970F0', b: '#7A41C8', t: '#53258F' }, ambre: { i: '#FFF0B8', c: '#FFC23D', b: '#E0921B', t: '#A8620C' } },
  coffre: { '': {}, royal: { m: '#5A6FD8', n: '#3F50B0', d: '#28357C', g: '#F2C14A' }, or: { m: '#FFDD7A', n: '#EDB53A', d: '#B97E14', g: '#FFF3B8', h: '#D9982A' }, glace: { m: '#BFEBFF', n: '#8FD0F2', d: '#4F9CCB', g: '#F4FBFF', h: '#8FB6D6' }, ombre: { m: '#4A4560', n: '#332F47', d: '#1F1C2E', g: '#A970F0', h: '#6B3FB0' } },
};
const VG = { flame: 'flamme', gem: 'gemme', chest: 'coffre', lid: 'coffre' };
export const varOf = (name) => VG[name];
export function sprite(name, v) {
  const pal = VG[name] && VAR[VG[name]][v] ? { ...PAL, ...VAR[VG[name]][v] } : PAL;
  const rows = SP[name], flat = ['home', 'book', 'flag', 'cal', 'me'].includes(name), pad = flat ? 0 : 1, w = rows[0].length, g = board(w + pad * 2, rows.length + pad * 2);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (pal[c]) g.px[(y + pad) * g.w + x + pad] = pal[c]; }));
  return flat ? g : outline(g);
}
export const SPRITES = Object.keys(SP);

/* ---------- décors derrière le personnage (96 × 64) ---------- */
export function scene(k) {
  const W = 96, H = 64, g = board(W, H), p = g.r; let sd = 7;
  const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const bands = (cs, h) => cs.forEach((c, i) => { const y = Math.floor((h / cs.length) * i); p(0, y, W, Math.ceil(h / cs.length) + 1, c); if (i) for (let x = i % 2; x < W; x += 2) p(x, y - 1, 1, 1, c); });
  const pine = (x, y, n, a, b) => { for (let i = 0; i < n; i++) { const w = 1 + Math.floor(i / 2) * 2 + (i % 4 > 1 ? 2 : 0); p(x - (w >> 1), y - n + i, w, 1, i % 4 === 3 ? b : a); } p(x, y, 1, 3, '#5E3218'); };
  if (k === 'foret') {
    bands(['#5FB3D9', '#86CBE3', '#B5E0E4', '#E3F0D2'], 42); p(74, 8, 10, 10, '#FFF3B8'); p(73, 10, 12, 6, '#FFF3B8');
    [[8, 9], [40, 14], [60, 7]].forEach(([x, y]) => { p(x, y, 12, 2, '#FFFFFF'); p(x + 3, y - 2, 6, 2, '#FFFFFF'); });
    for (let x = 0; x < W; x++) { const y = 30 + Math.round(4 * Math.sin(x * 0.09) + 2 * Math.sin(x * 0.23)); p(x, y, 1, 40, '#79B79A'); }
    for (let i = 0; i < 13; i++) pine(3 + i * 8, 45 + (i % 3), 15 + (i * 5) % 7, '#2E8767', '#1F6F5B');
    p(0, 46, W, 18, '#5FAE5A'); p(0, 46, W, 1, '#8CCB6C'); for (let i = 0; i < 40; i++) p(Math.floor(R() * W), 48 + Math.floor(R() * 15), 2, 1, i % 3 ? '#4B9549' : '#8CCB6C'); pine(6, 58, 30, '#1F6F5B', '#175547'); pine(90, 57, 26, '#1F6F5B', '#175547');
  } else if (k === 'plage') {
    bands(['#F2767A', '#F7936F', '#FBB36B', '#FFD27F', '#FFE9A8'], 34); p(41, 20, 14, 14, '#FFF7D0'); p(39, 23, 18, 11, '#FFF7D0');
    p(0, 34, W, 14, '#2E8FA6'); for (let i = 0; i < 26; i++) p(Math.floor(R() * W), 35 + Math.floor(R() * 12), 3 + Math.floor(R() * 5), 1, i % 2 ? '#57B5C2' : '#23768C'); for (let i = 0; i < 7; i++) p(43 - i + (i % 2) * 2, 35 + i * 2, 10 + i, 1, '#FFE9A8');
    p(0, 47, W, 2, '#EAF7F2'); p(0, 49, W, 15, '#EFC98A'); for (let i = 0; i < 40; i++) p(Math.floor(R() * W), 50 + Math.floor(R() * 14), 1, 1, i % 2 ? '#DDB06C' : '#FBE0AE');
    for (let i = 0; i < 34; i++) p(82 + Math.round(3 * Math.sin(i * 0.06)), 20 + i, 3, 1, i % 4 ? '#8A5130' : '#6C3D22');
    [[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 2]].forEach(([d, r]) => { for (let i = 0; i < 13; i++) p(83 + d * i, 19 + r * 2 + Math.round((i * i) / (18 - r * 5)) - (2 - r), 1, 2, r % 2 ? '#1F8A60' : '#2FA574'); });
  } else if (k === 'espace') {
    p(0, 0, W, H, '#141031'); for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) if (Math.sin(x * 0.06 + y * 0.05) + Math.sin(x * 0.03 - y * 0.09) > 1.1 && (x + y) % 2) p(x, y, 1, 1, '#2A1F5C');
    for (let i = 0; i < 70; i++) p(Math.floor(R() * W), Math.floor(R() * 46), 1, 1, ['#FFFFFF', '#A9A2E0', '#FFD25A'][i % 3]);
    for (let y = -9; y <= 9; y++) { const w = Math.floor(Math.sqrt(81 - y * y)); p(18 - w, 17 + y, w * 2, 1, y < -3 ? '#F7A66B' : y < 2 ? '#E0785A' : '#B54E56'); } for (let i = -15; i <= 15; i++) if (Math.abs(i) > 7) p(18 + i, 17 + Math.round(i * 0.25), 1, 2, '#FFE1A0');
    p(76, 9, 6, 6, '#8FD0F2'); p(75, 10, 8, 4, '#8FD0F2'); p(80, 11, 3, 4, '#4F9CCB');
    p(0, 47, W, 17, '#8E8AA8'); p(0, 47, W, 1, '#BDB9D3'); [[8, 52, 11], [40, 50, 8], [66, 55, 14], [26, 58, 9], [84, 51, 7]].forEach(([x, y, w]) => { p(x, y, w, 3, '#6D6989'); p(x + 1, y + 2, w - 1, 1, '#ACA8C6'); });
  } else if (k === 'neige') {
    bands(['#5E87B8', '#82A8CF', '#AFCBE3', '#DCE9F3'], 40); [[24, 40, '#7FA0C4'], [58, 46, '#6C8FB6'], [86, 34, '#7FA0C4']].forEach(([cx, h, c]) => { for (let i = 0; i < h; i++) { p(cx - Math.floor(i * 0.8), 50 - h + i, Math.floor(i * 1.6) + 1, 1, i < h * 0.32 + (i % 3) ? '#FFFFFF' : c); } });
    p(0, 45, W, 19, '#F4F8FC'); for (let i = 0; i < 26; i++) p(Math.floor(R() * W), 48 + Math.floor(R() * 15), 4, 1, '#D5E3EF'); [[8, 54, 24], [18, 50, 15], [88, 55, 26], [77, 50, 14]].forEach(([x, y, n]) => { pine(x, y, n, '#2C6479', '#E9F2F8'); }); for (let i = 0; i < 60; i++) p(Math.floor(R() * W), Math.floor(R() * H), 1, 1, '#FFFFFF');
  } else if (k === 'chambre') {
    p(0, 0, W, 48, '#6C7BC4'); for (let x = 0; x < W; x += 8) p(x, 0, 4, 48, '#6472BA'); p(0, 45, W, 3, '#F2E7D3'); p(0, 48, W, 16, '#B0703F'); for (let y = 48; y < 64; y += 4) { p(0, y, W, 1, '#8A5130'); for (let x = (y % 8) * 3; x < W; x += 24) p(x, y, 1, 4, '#8A5130'); }
    p(6, 7, 24, 22, '#F2E7D3'); p(8, 9, 20, 18, '#1E2A5C'); p(20, 11, 5, 5, '#FFF3B8'); [[10, 12], [14, 18], [11, 22], [24, 21], [17, 13]].forEach(([x, y]) => p(x, y, 1, 1, '#FFFFFF')); p(17, 9, 1, 18, '#F2E7D3'); p(8, 17, 20, 1, '#F2E7D3');
    p(64, 10, 28, 2, '#8A5130'); ['#D8463C', '#2A9A7E', '#F2C14A', '#EDEAF5', '#7B4FD1', '#2BB3D0', '#E0567A'].forEach((c, i) => p(66 + i * 3, 3 + (i % 3), 2, 7 - (i % 3), c)); p(64, 24, 28, 2, '#8A5130'); ['#F0A63A', '#23315E', '#D8463C', '#3FBF8A'].forEach((c, i) => p(67 + i * 3, 17 + (i % 2), 2, 7 - (i % 2), c)); p(83, 19, 5, 5, '#3FBF8A'); p(84, 22, 3, 2, '#D9A25F');
    p(62, 38, 34, 14, '#EDEAF5'); p(62, 41, 34, 9, '#D0447A'); p(62, 41, 34, 1, '#F78FAB'); p(84, 35, 10, 6, '#FFFFFF'); p(62, 50, 34, 3, '#5E3218'); p(20, 53, 50, 9, '#4F46E5'); p(22, 54, 46, 7, '#7D76F2');
    p(4, 34, 14, 2, '#5E3218'); p(5, 36, 2, 14, '#5E3218'); p(15, 36, 2, 14, '#5E3218'); p(8, 28, 6, 6, '#F2C14A'); p(10, 24, 2, 4, '#C28E1F');
  } else if (k === 'arcade') {
    p(0, 0, W, 48, '#241546'); for (let x = 0; x < W; x += 12) p(x, 0, 1, 48, '#30205C'); p(0, 5, W, 1, '#E0567A'); p(0, 7, W, 1, '#6FE3F2');
    [[2, '#D8463C', '#6FE3F2'], [20, '#2F6FDB', '#FFD25A'], [60, '#2A9A7E', '#F78FAB'], [78, '#F0A63A', '#7BE08A']].forEach(([x, c, e]) => { p(x, 13, 15, 38, c); p(x, 13, 2, 38, mixc(c)); p(x + 2, 14, 12, 4, '#FFF3B8'); p(x + 3, 20, 10, 10, '#0F0B22'); for (let i = 0; i < 5; i++) p(x + 4 + ((i * 5) % 8), 21 + i * 2, 2, 1, i % 2 ? e : '#FFFFFF'); p(x + 1, 32, 14, 3, '#1A1630'); p(x + 4, 30, 1, 3, '#D8463C'); p(x + 9, 33, 1, 1, '#FFD25A'); p(x + 11, 33, 1, 1, '#6FE3F2'); p(x + 5, 40, 5, 6, '#1A1630'); });
    for (let y = 48; y < 64; y += 4) for (let x = 0; x < W; x += 8) p(x + ((y / 4) % 2) * 4, y, 4, 4, '#4A2E8A'); g.px.forEach((c, i) => { if (!c) g.px[i] = '#2E1B5E'; });
  } else if (k === 'biblio') {
    p(0, 0, W, 48, '#4B2C17'); const cs = ['#A32C28', '#23315E', '#176B56', '#C28E1F', '#553199', '#CDBDA2', '#1E4C9E', '#8E2742'];
    for (let y = 2; y < 44; y += 14) { p(0, y + 11, W, 3, '#8A5130'); p(0, y + 11, W, 1, '#B0703F'); for (let x = 1; x < W - 2;) { const w = 2 + Math.floor(R() * 3), h = 7 + Math.floor(R() * 4), c = cs[Math.floor(R() * cs.length)]; if (R() > 0.09) { p(x, y + 11 - h, w, h, c); p(x, y + 13 - h, w, 1, '#F2C14A'); } x += w + (R() > 0.8 ? 1 : 0); } }
    [0, 31, 63, 94].forEach((x) => p(x, 0, 2, 48, '#6C4021')); p(0, 46, W, 2, '#3A2114'); p(0, 48, W, 16, '#7A3E2C'); for (let x = 2; x < W; x += 6) p(x, 50, 3, 1, '#9A5440'); p(12, 53, 72, 10, '#8E2742'); p(14, 54, 68, 8, '#B33A58'); p(16, 55, 64, 1, '#F2C14A'); p(16, 60, 64, 1, '#F2C14A');
  }
  return g;
}
const mixc = (c) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.72).toString(16).padStart(2, '0')).join('');

/* ---------- motif discret derrière tous les écrans ---------- */
const MO = {
  croix: ['..#..', '..#..', '#####', '..#..', '..#..'], feuille: ['....##', '..####', '.####.', '####..', '###...', '#.....'], lune: ['.###..', '###...', '##....', '##....', '###..#', '.####.'],
  coeur: ['.#.#.', '#####', '#####', '.###.', '..#..'], vague: ['..##....', '.#..#..#', '#....##.'], flocon: ['..#..', '#.#.#', '.###.', '#.#.#', '..#..'], livre: ['###.###', '#..#..#', '#..#..#', '###.###'],
  curseur: ['#....', '.#...', '..#..', '.#...', '#..##'], fantome: ['.####.', '######', '#.##.#', '######', '######', '#.##.#'], etoile: ['..#..', '..#..', '#####', '..#..', '..#..'],
};
export function pattern(k, col) {
  const g = board(104, 224), m = MO[k];
  for (let y = 0, j = 0; y < 224; y += 15, j++) for (let x = (j % 2) * 10 + 3; x < 104; x += 20) m.forEach((row, b) => [...row].forEach((c, a) => { if (c === '#') g.r(x + a, y + b + 3, 1, 1, col); }));
  return g;
}
