// File des récompenses : pendant une session, rien ne s'affiche (pas de messages qui coupent la révision).
// Tout est gardé et montré à la fin, avec les animations. En dehors d'une session : un petit message.
import { toast } from './ui';

let inSession = false;
let queue = [];
let last = 0;

export function setInSession(v) { inSession = v; if (v) queue = []; }
export function reward(r) {
  if (inSession) { queue.push(r); return; }
  // hors session : un message à la fois, espacés
  const now = Date.now();
  const at = Math.max(now + 300, last + 1500);
  last = at;
  setTimeout(() => toast(r.msg), at - now);
}
export function takeRewards() { const q = queue; queue = []; return q; }
