// Les outils d'un chapitre : fiches, quiz, vrai/faux, ordre, exercices, rédaction, bilan.
import { rad } from './look';
import React, { useMemo, useState, useRef } from 'react';
import { View, Text, Pressable, Animated, Alert, PanResponder } from 'react-native';
import { useApp, Card, H2, Txt, Rich, Btn, Row, Opt, Fb, Note, Progress, Input, Err, FadeIn, ask, toast } from './ui';
import { shuffle, items, mastery, grade, num, promptCorrect, promptExplain, pickPhrase, today } from './logic';
import { S, commit, matOf } from './store';
import { gemini } from './ai';
import { ChapterGrades } from './school';
import { addXp } from './progress';
import { idOf, report, EditItem, QualityCard } from './quality';
import { VocabAdd, VocabList, VocWrite, VocQuiz, DirSeg, liveVocab, pickDir, voc } from './vocab';

import { Item } from './item';
import { addJob } from './jobs';
import { openRedac } from './redac';


// Marque une question « hors programme » (elle disparaît des sessions)
export function skipItem(ch, id) { ch.skip = ch.skip || {}; ch.skip[id] = true; commit(); }

/* ---------- Fiches + association ---------- */
export function TFiches({ ch }) {
  const { C, setModal } = useApp(); const V = ch.pack.vocab;
  const live = () => liveVocab(ch);
  const [deck, setDeck] = useState(() => shuffle(live()).map((i) => ({ i, rev: pickDir(ch) === 'sens' })));
  const [known, setKnown] = useState(0);
  const [n, setN] = useState(0);
  const v = voc(ch);
  const redeal = () => { setDeck(shuffle(live()).map((i) => ({ i, rev: pickDir(ch) === 'sens' }))); setKnown(0); setN((k) => k + 1); };
  const top = (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <H2 style={{ marginBottom: 0 }}>📒 Mon vocabulaire</H2>
          <Txt muted style={{ fontSize: 12 }}>{V.length} mot{V.length > 1 ? 's' : ''}{v.locked ? ' · 🔒 seulement ma liste' : ''}{V.some((x) => !x.me) ? ` · ${V.filter((x) => !x.me).length} ajoutés par l'IA` : ''}</Txt>
        </View>
      </View>
      <Row style={{ marginTop: 10 }}>
        <Btn small label="＋ Ajouter ma liste" onPress={() => setModal(<VocabAdd ch={ch} />)} />
        {V.length > 0 && <Btn small kind="sec" label="📝 Gérer mes mots" onPress={() => setModal(<VocabList ch={ch} />)} />}
      </Row>
    </Card>
  );
  if (!V.length) return <View>{top}<Card><Txt muted>Pas encore de vocabulaire. Tape ou prends en photo ta liste : tu apprendras exactement ces mots, et rien d'autre.</Txt></Card></View>;
  const cur = deck[0] && V[deck[0].i] ? deck[0] : null;
  return (
    <View>
      {top}
      <Card>
        <H2>🃏 Flashcards</H2>
        <DirSeg ch={ch} onChange={redeal} />
        <Progress value={(known / Math.max(1, live().length)) * 100} />
        <Txt muted>{known} / {live().length} cartes sues</Txt>
        {cur ? (
          <Item key={n} it={{ t: 'v', x: V[cur.i], ch, id: 'v' + cur.i, rev: cur.rev }} onSkip={() => { skipItem(ch, 'v' + cur.i); setDeck(deck.slice(1)); setN((k) => k + 1); }}
            onGrade={(ok, h) => { const i = cur.i; grade(ch, 'v' + i, ok, h); commit(); const rest = deck.slice(1); if (ok) setKnown((k) => k + 1); else rest.splice(Math.min(3, rest.length), 0, cur); setDeck(rest); }}
            onNext={() => setN((k) => k + 1)} />
        ) : (
          <View style={{ marginTop: 10 }}><Txt>🎉 Toutes les cartes sont sues.</Txt><Btn label="Recommencer" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={redeal} /></View>
        )}
      </Card>
      <VocWrite ch={ch} />
      <VocQuiz ch={ch} />
      {live().length >= 2 && <Match V={V} ids={live()} />}
    </View>
  );
}
function Match({ V, ids }) {
  const { C } = useApp();
  const make = () => { const set = shuffle(ids).slice(0, Math.min(5, ids.length)); return { L: shuffle(set), R: shuffle(set) }; };
  const [g, setG] = useState(make);
  const [sel, setSel] = useState(null);
  const [done, setDone] = useState([]);
  const [errs, setErrs] = useState(0);
  const [flash, setFlash] = useState(null);
  const tap = (side, id) => {
    if (done.includes(id)) return;
    if (!sel) return setSel({ side, id });
    if (sel.side === side) return setSel(sel.id === id ? null : { side, id });
    if (sel.id === id) setDone([...done, id]);
    else { setErrs(errs + 1); setFlash(side + id); setTimeout(() => setFlash(null), 400); }
    setSel(null);
  };
  const cell = (side, id, label) => {
    const isDone = done.includes(id), isSel = sel && sel.side === side && sel.id === id, bad = flash === side + id;
    return (
      <Pressable key={side + id} onPress={() => tap(side, id)}
        style={{ flex: 1, minHeight: 52, padding: 10, borderRadius: rad(14), borderWidth: 1.5, justifyContent: 'center', borderColor: bad ? C.bad : isSel ? C.pri : C.line, backgroundColor: isDone ? C.okSoft : isSel ? C.priSoft : C.bg, opacity: isDone ? 0.4 : 1 }}>
        <Rich style={{ fontSize: 13, lineHeight: 18, fontWeight: side === 'w' ? '800' : '400' }}>{label}</Rich>
      </Pressable>
    );
  };
  return (
    <Card>
      <H2>🔗 Associe mot et définition</H2>
      <Txt muted>Touche un mot, puis sa définition.</Txt>
      <View style={{ gap: 8, marginTop: 10 }}>
        {g.L.map((a, k) => <View key={k} style={{ flexDirection: 'row', gap: 8 }}>{cell('w', a, V[a].terme)}{cell('d', g.R[k], V[g.R[k]].def)}</View>)}
      </View>
      {done.length === g.L.length && <Txt style={{ marginTop: 10 }}>{errs ? `✅ Terminé avec ${errs} erreur(s).` : '🌟 Parfait, sans erreur !'}</Txt>}
      <Btn kind="sec" label="Nouvelle série" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => { setG(make()); setDone([]); setErrs(0); setSel(null); }} />
    </Card>
  );
}

/* ---------- Quiz, vrai/faux, définitions (10 questions) ---------- */
const POOL = { q: 'qcm', f: 'vf', d: 'defs' };
export function TPractice({ ch, kind }) {
  const { C, setModal } = useApp();
  const pool = ch.pack[POOL[kind]] || [];
  const [filt, setFilt] = useState('tout');
  const pick = (f) => {
    const sk = ch.skip || {}, srs = ch.srs || {};
    let ids = pool.map((_, i) => i).filter((i) => !sk[kind + i]);
    if (f === 'dur') ids = ids.filter((i) => (pool[i].niv || 2) >= 3 || ((srs[kind + i] || {}).m || 0) >= 2);
    if (f === 'err') ids = ids.filter((i) => srs[kind + i] && (srs[kind + i].l === 0 || (srs[kind + i].m || 0) >= 1));
    if (f === 'new') ids = ids.filter((i) => !srs[kind + i]);
    return shuffle(ids).slice(0, 10);
  };
  const [list, setList] = useState(() => pick('tout'));
  const [i, setI] = useState(0);
  const [sc, setSc] = useState(0);
  const restart = (f = filt) => { setFilt(f); setList(pick(f)); setI(0); setSc(0); };
  const filters = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
      {[['tout', 'Toutes'], ['new', 'Jamais vues'], ['dur', '🔺 Difficiles'], ['err', '❌ Mes erreurs']].map(([k, l]) => (
        <Pressable key={k} onPress={() => restart(k)} style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: rad(999), borderWidth: 1.5, borderColor: filt === k ? C.pri : C.line, backgroundColor: filt === k ? C.priSoft : 'transparent' }}>
          <Text style={{ color: C.ink, fontWeight: filt === k ? '800' : '600', fontSize: 13 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
  if (!pool.length && kind === 'd') return <Card><Txt muted>Pas encore de questions de définition pour ce chapitre.</Txt><Txt muted style={{ marginTop: 6, fontSize: 13 }}>Ce sont des questions comme « Qu'est-ce que… ? » auxquelles tu réponds par écrit : l'appli vérifie que tu as employé les mots-clés exacts du cours.</Txt><Btn small label="✨ Créer les questions de définition" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => moreDefs(ch)} /></Card>;
  if (!list.length && i === 0) return <View>{filters}<Card><Txt muted>Aucune question dans cette sélection.</Txt></Card></View>;
  if (i >= list.length) {
    const r = sc / Math.max(1, list.length);
    return (
      <View>{filters}
      <Card style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 30, fontWeight: '800', color: C.ink }}>{String(sc).replace('.', ',')} / {list.length}</Text>
        <Txt center style={{ marginVertical: 10 }}>{r >= 0.9 ? 'Excellent.' : r >= 0.7 ? 'Bien. Encore un effort sur les questions ratées.' : r >= 0.5 ? 'Moyen : relis le cours puis recommence.' : "Relis l'onglet Cours puis réessaie."}</Txt>
        <Btn label="Nouvelle série" onPress={() => restart()} />
      </Card></View>
    );
  }
  const k = list[i];
  return (
    <View>
      {filters}
      <Card>
        <Progress value={(i / list.length) * 100} />
        <Txt muted>{kind === 'q' ? 'Question' : kind === 'd' ? 'Définition' : 'Affirmation'} {i + 1} / {list.length} · score {String(sc).replace('.', ',')}</Txt>
        <Item key={filt + i} it={{ t: kind, x: pool[k], ch, id: kind + k }} onGrade={(ok, h) => { grade(ch, kind + k, ok, h); commit(); if (ok) setSc((s) => s + (h ? 0.5 : 1)); }} onNext={() => setI(i + 1)}
          onSkip={() => { skipItem(ch, kind + k); setList(list.filter((_, j) => j !== i)); }} />
      </Card>
      {kind === 'd' && <Btn small kind="ghost" label="✨ Plus de questions de définition" style={{ alignSelf: 'flex-start' }} onPress={() => moreDefs(ch)} />}
    </View>
  );
}
function moreDefs(ch) {
  if (!S.settings.apiKey) return toast("Ajoute d'abord une clé IA dans ⚙️ Réglages.", 'bad');
  addJob({ kind: 'more', chId: ch.id, moreKind: 'defs', label: 'Questions de définition' });
  toast('✨ Création en arrière-plan…');
}

/* ---------- Remettre dans l'ordre ---------- */
export function TOrdre({ ch }) {
  const { C } = useApp(); const O = ch.pack.ordres;
  const [k, setK] = useState(0);
  const init = (kk) => shuffle(O[kk].etapes.map((_, i) => i));
  const [pool, setPool] = useState(() => init(0));
  const [done, setDone] = useState([]);
  const [checked, setChecked] = useState(false);
  const [msg, setMsg] = useState('');
  const E = O[k].etapes;
  const restart = (kk = k) => { setK(kk); setPool(init(kk)); setDone([]); setChecked(false); setMsg(''); };
  const good = done.filter((i, p) => i === p).length;
  return (
    <Card>
      {O.length > 1 && <Row style={{ marginBottom: 10 }}>{O.map((o, i) => <Btn key={i} small kind={i === k ? 'pri' : 'sec'} label={`Série ${i + 1}`} onPress={() => restart(i)} />)}</Row>}
      <H2><Rich style={{ fontSize: 18, fontWeight: '700' }}>{O[k].titre}</Rich></H2>
      <Txt muted>Touche les éléments dans le bon ordre. Touche un élément placé pour le retirer.</Txt>
      <Txt bold style={{ marginTop: 12 }}>Ton ordre</Txt>
      {done.length ? done.map((i, p) => (
        <Pressable key={i} onPress={() => { setPool([...pool, i]); setDone(done.filter((_, q) => q !== p)); setChecked(false); setMsg(''); }}
          style={{ flexDirection: 'row', gap: 8, padding: 10, borderRadius: rad(14), borderWidth: 1.5, marginVertical: 4, borderColor: checked ? (i === p ? C.ok : C.bad) : C.line, backgroundColor: checked ? (i === p ? C.okSoft : C.badSoft) : C.bg }}>
          <Text style={{ color: C.pri, fontWeight: '700' }}>{p + 1}.</Text>
          <View style={{ flex: 1 }}><Rich style={{ fontSize: 15 }}>{E[i].t + (checked && E[i].d ? `  <b>(${E[i].d})</b>` : '')}</Rich></View>
        </Pressable>
      )) : <Txt muted>Rien pour l'instant.</Txt>}
      <Txt bold style={{ marginTop: 12 }}>À placer</Txt>
      {pool.length ? pool.map((i) => (
        <Pressable key={i} onPress={() => { setPool(pool.filter((x) => x !== i)); setDone([...done, i]); setChecked(false); setMsg(''); }}
          style={{ flexDirection: 'row', gap: 8, padding: 10, borderRadius: rad(14), borderWidth: 1.5, borderColor: C.line, backgroundColor: C.bg, marginVertical: 4 }}>
          <Text style={{ color: C.pri, fontWeight: '700' }}>＋</Text>
          <View style={{ flex: 1 }}><Rich style={{ fontSize: 15 }}>{E[i].t}</Rich></View>
        </Pressable>
      )) : <Txt muted>Tout est placé.</Txt>}
      <Row style={{ marginTop: 10 }}>
        <Btn label="Vérifier" onPress={() => { if (pool.length) return setMsg('Place d\'abord tous les éléments.'); setChecked(true); setMsg(''); }} />
        <Btn kind="sec" label="Recommencer" onPress={() => restart()} />
      </Row>
      <Err>{msg}</Err>
      {checked && <Fb ok={good === done.length}><Txt>{good === done.length ? '🌟 Parfait !' : `${good} / ${done.length} bien placés. Touche les éléments en rouge pour les replacer.`}</Txt></Fb>}
    </Card>
  );
}

/* ---------- Exercices ---------- */
const LVL = { 1: ['🟢', 'Facile'], 2: ['🟠', 'Moyen'], 3: ['🔴', 'Difficile'] };
export function TExos({ ch, onMore }) {
  const { C } = useApp(); const E = ch.pack.exercices;
  const [lv, setLv] = useState(0); // 0 = tous
  // du plus facile au plus difficile (mélangés à l'intérieur d'un même niveau)
  const [rnd] = useState(() => E.map(() => Math.random()));
  const order = E.map((_, k) => k).filter((k) => !lv || (E[k].niveau || 2) === lv).sort((a, b) => ((E[a].niveau || 2) - (E[b].niveau || 2)) || rnd[a] - rnd[b]);
  const [i, setI] = useState(0);
  const [val, setVal] = useState('');
  const [res, setRes] = useState(null); // null | 'ok' | 'bad' | 'sol'
  const [hint, setHint] = useState('');
  const [tips, setTips] = useState(0); // indices de méthode affichés
  const [err, setErr] = useState('');
  const [tried, setTried] = useState(false);
  const [score, setScore] = useState({ ok: 0, tot: 0 });
  if (!E.length) return <Card><Txt muted>Pas d'exercices pour ce chapitre.</Txt><Btn label="✨ Demander des exercices à l'IA" style={{ marginTop: 10 }} onPress={onMore} /></Card>;
  const n = order.length;
  const idx = n ? order[i % n] : 0;
  const x = E[idx] || E[0];
  const done = (ch.exoOk || {})[idx];
  const count = (good) => {
    if (tried) return;
    setTried(true); setScore((s) => ({ ok: s.ok + (good ? 1 : 0), tot: s.tot + 1 }));
    if (good) { ch.exoOk = { ...(ch.exoOk || {}), [idx]: true }; addXp(10 + 5 * ((x.niveau || 2) - 1)); commit(); }
  };
  const check = () => {
    const v = num(val), a = num(x.reponse);
    if (isNaN(v)) return setErr('Entre un nombre.');
    const good = Math.abs(v - a) <= Math.abs(a) * 0.02 + 1e-9; count(good);
    setHint(!good && a && (Math.abs(v - a * 1000) <= Math.abs(a * 1000) * 0.02 || Math.abs(v - a / 1000) <= Math.abs(a / 1000) * 0.02) ? ' 💡 Tu es à un facteur 1000 près : vérifie tes conversions.' : (x.methode || []).length > tips ? ' Prends un indice 💡 pour la méthode.' : ' Réessaie ou regarde la correction.');
    setRes(good ? 'ok' : 'bad');
  };
  const next = () => { setI(i + 1); setVal(''); setRes(null); setErr(''); setTried(false); setTips(0); };
  const counts = [1, 2, 3].map((l) => E.filter((e) => (e.niveau || 2) === l).length);
  const [ic, lab] = LVL[x.niveau || 2];
  return (
    <View>
      <Row style={{ marginBottom: 10 }}>
        {[0, 1, 2, 3].map((l) => (l && !counts[l - 1] ? null : (
          <Btn key={l} small kind={lv === l ? 'pri' : 'sec'} label={l ? `${LVL[l][0]} ${LVL[l][1]} (${counts[l - 1]})` : `Tous (${E.length})`} onPress={() => { setLv(l); setI(0); setVal(''); setRes(null); setTips(0); setTried(false); }} />
        )))}
      </Row>
      {!n ? <Card><Txt muted>Aucun exercice de ce niveau.</Txt></Card> : (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt muted>Exercice {(i % n) + 1} / {n}{score.tot ? ` · réussis du 1er coup : ${score.ok}/${score.tot}` : ''}</Txt>
          <Text style={{ fontWeight: '800', color: C.muted, fontSize: 13 }}>{ic} {lab}{done ? ' · ✅' : ''}</Text>
        </Row>
        <Rich style={{ marginVertical: 10 }}>{x.enonce}</Rich>
        {(x.methode || []).slice(0, tips).map((t, k) => (
          <View key={k} style={{ backgroundColor: C.warnSoft, borderRadius: rad(12), padding: 10, marginBottom: 6 }}>
            <Rich style={{ fontSize: 14 }}>{`💡 ${t}`}</Rich>
          </View>
        ))}
        {x.numerique ? (
          <Row style={{ flexWrap: 'nowrap' }}>
            <Input style={{ flex: 1 }} value={val} onChangeText={(t) => { setVal(t); setErr(''); }} keyboardType="decimal-pad" placeholder="Ta réponse" onSubmitEditing={check} />
            {x.unite ? <Rich style={{ fontWeight: '700' }}>{x.unite}</Rich> : null}
          </Row>
        ) : <Txt muted>Cherche sur ton brouillon, puis regarde la correction.</Txt>}
        <Err>{err}</Err>
        <Row style={{ marginTop: 10 }}>
          {x.numerique && <Btn label="Vérifier" onPress={check} />}
          {(x.methode || []).length > tips && res !== 'ok' && res !== 'sol' && <Btn kind="sec" label={`💡 Indice ${tips + 1}/${x.methode.length}`} onPress={() => setTips(tips + 1)} />}
          <Btn kind="sec" label="Correction" onPress={() => { count(false); setRes('sol'); }} />
          <Btn kind="sec" label="Suivant ➜" onPress={next} />
        </Row>
        {res === 'bad' && <Fb ok={false}><Txt>❌ Pas encore.{hint}</Txt></Fb>}
        {(res === 'ok' || res === 'sol') && <Fb ok><Rich style={{ fontSize: 15 }}>{(res === 'ok' ? '<b>✅ Juste !</b>\n' : '') + `<b>Correction</b> (réponse : ${x.reponse} ${x.unite})\n${x.correction}`}</Rich></Fb>}
      </Card>
      )}
      <Btn kind="ghost" label="✨ Encore des exercices (avec d'autres valeurs)" onPress={onMore} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

/* ---------- Rédaction corrigée par l'IA ---------- */
export function TRedac({ ch }) {
  const { S, matOf, go } = useApp(); const O = ch.pack.ouvertes;
  const [k, setK] = useState(0);
  const [txt, setTxt] = useState('');
  const [out, setOut] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const x = O[k];
  const correct = async () => {
    if (txt.trim().length < 15) return setErr("Écris d'abord une vraie réponse.");
    setLoading(true); setErr('');
    try {
      const r = await gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptCorrect(matOf(ch).nom, ch.titre, x, txt.trim()), json: false });
      setOut({ ok: true, text: r.replace(/[*#]/g, '') });
    } catch (e) { setOut({ ok: false, text: e.message }); }
    setLoading(false);
  };
  return (
    <Card>
      {O.length > 1 && <Row style={{ marginBottom: 10 }}>{O.map((_, i) => <Btn key={i} small kind={i === k ? 'pri' : 'sec'} label={`Q${i + 1}`} onPress={() => { setK(i); setTxt(''); setOut(null); setErr(''); }} />)}</Row>}
      <Rich style={{ fontWeight: '700', marginBottom: 10 }}>{x.q}</Rich>
      <Input multiline value={txt} onChangeText={(t) => { setTxt(t); setErr(''); }} placeholder="Écris ta réponse comme au contrôle" />
      <Err>{err}</Err>
      <Row style={{ marginTop: 10 }}>
        <Btn label={loading ? 'Correction…' : "✨ Faire corriger par l'IA"} disabled={loading} onPress={correct} />
        <Btn kind="sec" label="Voir les attendus" onPress={() => setOut({ ok: true, text: '<b>Éléments attendus</b>\n' + x.attendus })} />
      </Row>
      <Btn kind="ghost" small label="✍️ Travailler ce sujet dans l'atelier de rédaction" style={{ marginTop: 8, alignSelf: 'flex-start' }}
        onPress={() => openRedac(go, { mat: matOf(ch).nom, sujet: x.q, attendus: x.attendus, back: { name: 'ch', id: ch.id, tab: 'redac' } })} />
      {out && <Fb ok={out.ok}><Rich style={{ fontSize: 15 }}>{out.text}</Rich></Fb>}
    </Card>
  );
}

/* ---------- Bilan ---------- */
// Réussite par type de question : montre où l'on bloque (définitions écrites, QCM, vrai/faux…)
function TypeStats({ ch }) {
  const { C } = useApp();
  const s = ch.srs || {};
  const T = [['v', '🃏 Fiches'], ['d', '✍️ Définitions'], ['q', '❓ QCM'], ['f', '⚖️ Vrai/faux']];
  const rows = T.map(([t, l]) => {
    const its = items(ch).filter((i) => i.t === t);
    const seen = its.filter((i) => s[i.id]);
    const ok = seen.filter((i) => s[i.id].b >= 3).length;
    const err = seen.filter((i) => (s[i.id].m || 0) > 0).length;
    return { t, l, n: its.length, seen: seen.length, ok, err, rate: seen.length ? Math.round((ok / seen.length) * 100) : null };
  }).filter((r) => r.n);
  if (!rows.some((r) => r.seen)) return null;
  const weak = rows.filter((r) => r.seen >= 3).sort((a, b) => a.rate - b.rate)[0];
  return (
    <View style={{ marginTop: 14 }}>
      <Txt bold>Par type de question</Txt>
      {rows.map((r) => (
        <View key={r.t} style={{ marginTop: 8 }}>
          <View style={{ flexDirection: 'row' }}><Txt style={{ flex: 1, fontSize: 14 }}>{r.l}</Txt><Txt muted style={{ fontSize: 13 }}>{r.rate === null ? 'pas encore travaillé' : `${r.rate} % maîtrisé · ${r.err} erreur${r.err > 1 ? 's' : ''}`}</Txt></View>
          <Progress value={r.rate || 0} color={r.rate === null ? C.line : r.rate >= 70 ? C.ok : r.rate >= 40 ? C.warn : C.bad} />
        </View>
      ))}
      {weak && weak.rate < 60 && <Txt muted style={{ fontSize: 13, marginTop: 8 }}>👉 Point faible : {weak.l.replace(/^\S+ /, '').toLowerCase()}. Entraîne-toi dans l'onglet correspondant (filtre « Mes erreurs »).</Txt>}
    </View>
  );
}
export function TBilan({ ch }) {
  const { C } = useApp();
  const it = items(ch), s = ch.srs || {}; const box = [0, 0, 0];
  const hidden = Object.values(ch.skip || {}).filter(Boolean).length;
  const exams = ch.exams || [];
  it.forEach((i) => { const b = s[i.id] ? s[i.id].b : 0; box[b === 0 ? 0 : b < 3 ? 1 : 2]++; });
  ch.auto = ch.auto || {};
  const Stat = ({ v, l }) => <View style={{ flex: 1, minWidth: '45%', backgroundColor: C.bg, borderRadius: rad(14), padding: 10 }}><Text style={{ fontSize: 24, fontWeight: '800', color: C.ink }}>{v}</Text><Txt muted>{l}</Txt></View>;
  return (
    <View>
      <ChapterGrades ch={ch} />
      <QualityCard ch={ch} />
      <Card>
        <H2>📊 Où j'en suis</H2>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Stat v={mastery(ch) + ' %'} l="maîtrisé" /><Stat v={it.length} l="questions et fiches" />
          <Stat v={box[1]} l="en cours d'apprentissage" /><Stat v={box[0]} l="jamais vues" />
        </View>
        <TypeStats ch={ch} />
        {exams.length > 0 && <Txt style={{ marginTop: 12 }}>📝 Examens blancs : {exams.slice(-5).map((e) => e.note + '/20').join(' → ')}</Txt>}
        {hidden > 0 && <Txt muted style={{ marginTop: 12 }}>🚫 {hidden} élément{hidden > 1 ? 's' : ''} masqué{hidden > 1 ? 's' : ''} (hors programme ou écarté{hidden > 1 ? 's' : ''}) : voir « Qualité des questions ».</Txt>}
      </Card>
      {ch.pack.competences.length > 0 && (
        <Card>
          <H2>🎯 Je sais faire…</H2>
          {ch.pack.competences.map((t, i) => (
            <View key={i} style={{ paddingVertical: 10, borderBottomWidth: i < ch.pack.competences.length - 1 ? 1 : 0, borderColor: C.line }}>
              <Rich>{t}</Rich>
              <Row style={{ marginTop: 6 }}>
                {['☹️', '😐', '😊'].map((e, kk) => (
                  <Pressable key={kk} onPress={() => { ch.auto[i] = kk; commit(); }}
                    style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: rad(14), borderWidth: 2, borderColor: ch.auto[i] === kk ? C.pri : 'transparent', opacity: ch.auto[i] === kk ? 1 : 0.45 }}>
                    <Text style={{ fontSize: 24 }}>{e}</Text>
                  </Pressable>
                ))}
              </Row>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}
