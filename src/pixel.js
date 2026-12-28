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

// mood : '' (calme), 'joie' (bras levés), 'clin' (yeux fermés)
export function avatar(s, mood) {
  const W = s.pet ? 44 : 28, g = board(W, 51), p = (x, y, w, h, c) => g.r(x + 2, y + 2, w, h, c);
  const SK = SKIN[s.peau] || SKIN.c, HR = HAIR[s.hair] || HAIR.brun, T = TINT[s.teinte] || TINT.ambre, joy = mood === 'joie', hat = s.tete === 'bonnet' || s.tete === 'casquette' || s.tete === 'beret' || s.tete === 'capuche';
  if (s.cou === 'sac') { p(5, 22, 14, 11, '#8C5A34'); p(18, 23, 1, 10, '#5F3A1F'); }
  if (s.base === 'long') { p(5, 8, 14, 15, HR[0]); p(5, 8, 2, 15, HR[1]); p(17, 9, 2, 14, HR[2]); p(4, 11, 1, 10, HR[0]); p(19, 11, 1, 10, HR[2]); }
  // jambes
  const J = { jean: ['#2E3A63', '#425086', '#1E2645'], cargo: ['#6C6A45', '#8A875C', '#4B4A2E'], jogging: ['#4A4A57', '#66667A', '#33333E'], clair: ['#D9CDB4', '#F1E8D5', '#AE9F80'] }[s.bas] || ['#2E3A63', '#425086', '#1E2645'];
  p(7, 33, 10, 3, J[0]); p(7, 35, 4, 8, J[0]); p(13, 35, 4, 8, J[0]); p(7, 34, 1, 9, J[1]); p(13, 36, 1, 7, J[1]); p(10, 35, 1, 8, J[2]); p(16, 34, 1, 9, J[2]); p(11, 35, 2, 1, J[2]);
  if (s.bas === 'cargo') { p(6, 37, 2, 3, J[2]); p(16, 37, 2, 3, J[2]); }
  if (s.bas === 'jogging') { p(7, 35, 1, 8, '#F4F2EE'); p(16, 35, 1, 8, '#F4F2EE'); }
  p(6, 43, 5, 2, '#F4F2EE'); p(13, 43, 5, 2, '#F4F2EE'); p(8, 43, 3, 1, '#D8463C'); p(15, 43, 3, 1, '#D8463C'); p(6, 45, 5, 1, '#B9B6C4'); p(13, 45, 5, 1, '#B9B6C4');
  // bras et torse
  const h = s.haut, SL = h === 'varsity' ? ['#F2E7D3', '#FFFFFF', '#CDBDA2'] : T, tee = h === 'tshirt';
  if (joy) {
    [[2, 0], [19, 1]].forEach(([x, r]) => { p(x, 14, 3, 9, tee ? SK[r] : SL[r ? 2 : 0]); p(x, 14, 1, 8, tee ? SK[0] : SL[r ? 0 : 1]); if (tee) p(x, 20, 3, 3, T[r ? 2 : 0]); p(x, 11, 3, 3, SK[r]); });
    p(4, 22, 3, 3, SL[0]); p(17, 22, 3, 3, SL[2]);
  } else {
    p(4, 23, 3, 10, SL[0]); p(17, 23, 3, 10, SL[0]); p(5, 22, 2, 1, SL[0]); p(17, 22, 2, 1, SL[0]); p(4, 24, 1, 8, SL[1]); p(6, 25, 1, 8, SL[2]); p(19, 24, 1, 9, SL[2]);
    if (tee) { p(4, 27, 3, 6, SK[0]); p(17, 27, 3, 6, SK[1]); p(6, 27, 1, 6, SK[1]); }
    p(4, 33, 3, 2, SK[0]); p(17, 33, 3, 2, SK[1]);
  }
  p(7, 21, 10, 13, T[0]); p(7, 22, 1, 11, T[1]); p(8, 22, 1, 4, T[1]); p(15, 22, 2, 12, T[2]); p(7, 33, 10, 1, T[2]);
  if (tee) { p(10, 21, 4, 1, SK[1]); p(10, 25, 4, 4, T[1]); p(11, 26, 2, 2, T[2]); }
  if (h === 'hoodie') { p(8, 20, 8, 2, T[2]); p(7, 20, 2, 3, T[1]); p(15, 20, 2, 3, T[0]); p(10, 22, 1, 4, '#FFF6E6'); p(13, 22, 1, 3, '#FFF6E6'); p(9, 28, 6, 4, T[2]); p(9, 28, 6, 1, T[1]); if (!joy) { p(4, 32, 3, 1, T[2]); p(17, 32, 3, 1, T[2]); } }
  if (h === 'varsity') { p(8, 20, 8, 1, '#F2E7D3'); p(11, 21, 2, 12, T[2]); p(11, 23, 1, 1, '#FFFFFF'); p(11, 26, 1, 1, '#FFFFFF'); p(11, 29, 1, 1, '#FFFFFF'); p(14, 24, 2, 3, '#F2C14A'); p(7, 32, 10, 1, '#F2E7D3'); if (!joy) { p(4, 32, 3, 1, T[0]); p(17, 32, 3, 1, T[0]); } }
  if (h === 'doudoune') { [23, 26, 29, 32].forEach((y) => { p(7, y, 10, 1, T[2]); p(7, y + 1, 4, 1, T[1]); if (!joy) { p(4, y + 1, 3, 1, T[2]); p(17, y + 1, 3, 1, T[2]); } }); if (!joy) { p(3, 24, 1, 8, T[0]); p(20, 24, 1, 8, T[2]); } p(8, 19, 8, 3, T[0]); p(8, 19, 5, 1, T[1]); p(12, 21, 1, 13, T[2]); }
  if (h === 'long') { p(7, 33, 4, 8, T[0]); p(13, 33, 4, 8, T[0]); p(7, 33, 1, 8, T[1]); p(16, 33, 1, 8, T[2]); p(10, 33, 1, 7, T[2]); p(10, 20, 4, 5, '#E9E4F0'); p(8, 20, 2, 6, T[1]); p(14, 20, 2, 6, T[2]); p(10, 25, 1, 2, T[1]); p(11, 26, 1, 8, T[2]); p(13, 28, 1, 1, '#D9B65A'); p(13, 31, 1, 1, '#D9B65A'); }
  if (h === 'costume') { p(10, 20, 4, 8, '#F7F5FB'); p(11, 21, 2, 1, '#A32C38'); p(11, 22, 2, 5, '#D8463C'); p(11, 27, 2, 1, '#A32C38'); p(8, 20, 2, 5, T[1]); p(9, 25, 1, 2, T[1]); p(14, 20, 2, 5, T[2]); p(14, 25, 1, 2, T[2]); p(11, 28, 1, 6, T[2]); p(13, 30, 1, 1, '#F2C14A'); p(15, 24, 1, 1, '#FFFFFF'); }
  if (s.cou === 'sac') { p(8, 21, 1, 9, '#A97245'); p(15, 21, 1, 9, '#6F4526'); }
  // cou et tête
  p(10, 19, 4, 2, SK[1]);
  p(7, 8, 10, 11, SK[0]); p(7, 18, 1, 1, null); p(16, 18, 1, 1, null); p(15, 10, 2, 8, SK[1]); p(9, 18, 7, 1, SK[1]); p(6, 13, 1, 2, SK[0]); p(17, 13, 1, 2, SK[1]);
  p(8, 11, 3, 1, HR[2]); p(13, 11, 3, 1, HR[2]);
  if (joy) { p(8, 14, 1, 1, EYE); p(9, 13, 1, 1, EYE); p(10, 14, 1, 1, EYE); p(13, 14, 1, 1, EYE); p(14, 13, 1, 1, EYE); p(15, 14, 1, 1, EYE); p(10, 16, 4, 1, '#7A2B30'); p(11, 17, 2, 1, '#E9857E'); }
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
  if (s.tete === 'bonnet') { p(7, 3, 10, 5, '#D8463C'); p(8, 2, 8, 1, '#D8463C'); p(6, 5, 1, 3, '#D8463C'); p(17, 5, 1, 3, '#A32C28'); p(15, 3, 2, 5, '#A32C28'); p(8, 3, 3, 2, '#F2766A'); p(6, 7, 12, 3, '#F2E7D3'); [7, 9, 11, 13, 15, 17].forEach((x) => p(x, 7, 1, 3, '#CDBDA2')); }
  if (s.tete === 'casquette') { p(7, 4, 10, 4, '#2F6FDB'); p(8, 3, 8, 1, '#2F6FDB'); p(15, 4, 2, 4, '#1E4C9E'); p(8, 4, 4, 1, '#6FA2F5'); p(4, 8, 10, 1, '#1E4C9E'); p(3, 9, 9, 1, '#163A7A'); p(9, 5, 3, 2, '#FFFFFF'); }
  if (s.tete === 'beret') { p(6, 4, 12, 3, '#23315E'); p(5, 5, 4, 3, '#23315E'); p(8, 3, 9, 1, '#23315E'); p(7, 7, 11, 1, '#151F42'); p(16, 4, 3, 3, '#1A254C'); p(8, 4, 4, 1, '#4A5E9C'); p(12, 1, 1, 2, '#23315E'); }
  if (s.tete === 'capuche') { p(6, 4, 12, 4, T[0]); p(8, 3, 8, 1, T[0]); p(5, 6, 2, 14, T[0]); p(17, 6, 2, 14, T[2]); p(8, 4, 5, 1, T[1]); p(5, 7, 1, 11, T[1]); p(7, 8, 10, 1, T[2]); p(6, 19, 2, 2, T[2]); p(16, 19, 2, 2, T[2]); }
  if (s.tete === 'couronne') { const y = s.base === 'boucle' ? 1 : 3; p(7, y, 10, 2, '#F2C14A'); [7, 11, 12, 16].forEach((x) => p(x, y - 2, 1, 2, '#F2C14A')); p(9, y - 1, 1, 1, '#F2C14A'); p(14, y - 1, 1, 1, '#F2C14A'); p(7, y + 1, 10, 1, '#C28E1F'); p(9, y, 1, 1, '#D8463C'); p(14, y, 1, 1, '#2F6FDB'); p(8, y, 1, 1, '#FFF0B8'); }
  if (s.tete === 'casque') { const y = s.base === 'boucle' ? 1 : s.base === 'degrade' ? 3 : 3; p(7, y, 10, 1, '#EDEBF5'); p(6, y + 1, 1, 9 - y + 2, '#EDEBF5'); p(17, y + 1, 1, 9 - y + 2, '#B5B1C8'); p(4, 11, 3, 6, '#EDEBF5'); p(4, 12, 1, 4, '#4F46E5'); p(17, 11, 3, 6, '#CFCBDD'); p(19, 12, 1, 4, '#4F46E5'); }
  if (s.yeux === 'rondes') { [7, 13].forEach((x) => { p(x, 12, 4, 1, '#C99A3B'); p(x, 15, 4, 1, '#C99A3B'); p(x, 13, 1, 2, '#C99A3B'); p(x + 3, 13, 1, 2, '#C99A3B'); }); p(11, 13, 2, 1, '#C99A3B'); }
  if (s.yeux === 'carrees') { [7, 13].forEach((x) => { p(x, 12, 4, 1, '#2A2438'); p(x, 15, 4, 1, '#2A2438'); p(x, 13, 1, 2, '#2A2438'); p(x + 3, 13, 1, 2, '#2A2438'); }); p(11, 12, 2, 1, '#2A2438'); }
  if (s.yeux === 'noires') { p(7, 12, 10, 1, '#17152E'); p(7, 13, 4, 2, '#17152E'); p(13, 13, 4, 2, '#17152E'); p(8, 13, 1, 1, '#7C78B8'); p(14, 13, 1, 1, '#7C78B8'); }
  if (s.cou === 'echarpe') { p(7, 19, 10, 3, '#D8463C'); p(7, 19, 10, 1, '#F2766A'); p(15, 20, 2, 2, '#A32C28'); p(13, 22, 3, 7, '#D8463C'); p(15, 22, 1, 7, '#A32C28'); p(13, 27, 3, 1, '#F2E7D3'); }
  if (s.cou === 'medaille') { p(9, 21, 1, 3, '#2F6FDB'); p(10, 23, 1, 2, '#2F6FDB'); p(14, 21, 1, 3, '#2F6FDB'); p(13, 23, 1, 2, '#2F6FDB'); p(11, 25, 2, 3, '#F2C14A'); p(10, 26, 4, 1, '#F2C14A'); p(11, 26, 1, 1, '#FFF0B8'); }
  // compagnon
  const q = (x, y, w, hh, c) => p(x + 25, y + (joy ? 28 : 31), w, hh, c);
  if (s.pet === 'chat') { const k = ['#3A3750', '#5A5675', '#25233A']; q(3, 6, 8, 9, k[0]); q(2, 1, 9, 7, k[0]); q(2, -1, 2, 2, k[0]); q(9, -1, 2, 2, k[0]); q(3, 0, 1, 1, '#E59AA8'); q(9, 0, 1, 1, '#E59AA8'); q(9, 7, 2, 8, k[2]); q(3, 2, 3, 1, k[1]); q(3, 4, 2, 2, '#B5E36A'); q(8, 4, 2, 2, '#B5E36A'); q(4, 4, 1, 2, EYE); q(8, 4, 1, 2, EYE); q(6, 6, 1, 1, '#E59AA8'); q(4, 9, 3, 5, '#EDEAF5'); q(11, 12, 3, 2, k[0]); q(13, 8, 1, 5, k[0]); q(3, 14, 3, 1, '#EDEAF5'); q(7, 14, 3, 1, '#C9C4DA'); }
  if (s.pet === 'renard') { q(3, 6, 7, 9, '#E2692B'); q(2, 1, 9, 6, '#E2692B'); q(2, -2, 2, 3, '#E2692B'); q(9, -2, 2, 3, '#E2692B'); q(2, -2, 1, 1, '#3A1B14'); q(10, -2, 1, 1, '#3A1B14'); q(2, 5, 3, 2, '#FFF1DF'); q(8, 5, 3, 2, '#FFF1DF'); q(5, 6, 3, 2, '#FFF1DF'); q(4, 3, 1, 2, EYE); q(8, 3, 1, 2, EYE); q(6, 6, 1, 1, EYE); q(5, 8, 3, 5, '#FFF1DF'); q(9, 8, 1, 7, '#B84A18'); q(10, 9, 4, 5, '#E2692B'); q(12, 7, 2, 3, '#FFF1DF'); q(3, 14, 2, 1, '#3A1B14'); q(7, 14, 2, 1, '#3A1B14'); }
  if (s.pet === 'hibou') { q(2, 1, 9, 13, '#8A6242'); q(3, 0, 7, 1, '#8A6242'); q(2, -1, 1, 2, '#8A6242'); q(10, -1, 1, 2, '#8A6242'); q(9, 3, 2, 11, '#674529'); q(3, 2, 3, 4, '#F6E9D0'); q(7, 2, 3, 4, '#F6E9D0'); q(4, 3, 2, 2, EYE); q(7, 3, 2, 2, EYE); q(4, 3, 1, 1, '#FFFFFF'); q(7, 3, 1, 1, '#FFFFFF'); q(6, 5, 1, 2, '#F0A63A'); q(4, 8, 5, 5, '#E3CBA2'); [[5, 9], [7, 9], [6, 11], [4, 11], [8, 11]].forEach((a) => q(a[0], a[1], 1, 1, '#8A6242')); q(1, 5, 1, 7, '#674529'); q(4, 14, 2, 1, '#F0A63A'); q(7, 14, 2, 1, '#F0A63A'); }
  return outline(g);
}
export const head = (g) => crop(g, 0, 0, 28, 25);
export const body = (g) => crop(g, 2, 18, 24, 21);
export const petOnly = (g) => crop(g, 26, 28, 18, 21);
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
export function sprite(name) {
  const rows = SP[name], flat = ['home', 'book', 'flag', 'cal', 'me'].includes(name), pad = flat ? 0 : 1, w = rows[0].length, g = board(w + pad * 2, rows.length + pad * 2);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (PAL[c]) g.px[(y + pad) * g.w + x + pad] = PAL[c]; }));
  return flat ? g : outline(g);
}
export const SPRITES = Object.keys(SP);
