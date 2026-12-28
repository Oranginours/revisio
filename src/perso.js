// 🧍 Écran « Perso » : personnage, tenues, compagnon et thèmes de l'appli.
import { rad, T9 } from './look';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, ImageBackground } from 'react-native';
import { useApp, Txt, Btn, Progress, Pop } from './ui';
import { S, commit } from './store';
import { Avatar, AvatarPic, Decor, myAvatar, DEF } from './avatar';
import { CATS, TINTABLE, slotName, GROUPS, item, own, condOf, equip, buyItem } from './shop';
import { ItemArt, VILLE, Print } from './item-art';
import { Gem, StarBurst, PixBurst, Bump, buzz } from './juice';
import { levelOf } from './progress';
import { SKIN, HAIR, TINT } from './pixel';

const PRE = [
  {}, { base: 'degrade', hair: 'noir', peau: 'e', haut: 'tshirt', teinte: 'bleu', bas: 'jogging' }, { base: 'long', hair: 'blond', peau: 'a', teinte: 'vert' },
  { base: 'tresses', hair: 'noir', peau: 'd', haut: 'tshirt', teinte: 'rouge' }, { base: 'boucle', hair: 'chatain', peau: 'b', teinte: 'bleu', bas: 'jogging' }, { base: 'chignon', hair: 'roux', peau: 'a', haut: 'tshirt', teinte: 'ambre' },
].map((x) => ({ ...DEF, ...x }));
const SW = { hair: HAIR, peau: SKIN, teinte: TINT, basc: TINT, tetec: TINT, couc: TINT };

// Premier choix : six modèles de départ, tout se change ensuite
export function Starter() {
  const { C, go } = useApp();
  return (
    <View>
      <Text style={{ color: C.ink, fontSize: 24, ...T9() }}>Choisis ton personnage</Text>
      <Txt muted style={{ marginTop: 4, marginBottom: 12 }}>Coiffure, peau et vêtements se changent juste après.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {PRE.map((c, i) => (
          <Pressable key={i} onPress={() => { S.profil.av = c; commit(); go({ name: 'perso' }); }} style={({ pressed }) => ({ width: '31.5%', backgroundColor: ['#4F46E5', '#E0851B', '#2A9A7E', '#D0447A', '#2F6FDB', '#7B4FD1'][i], borderRadius: rad(20), paddingTop: 14, alignItems: 'center', overflow: 'hidden', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <AvatarPic cfg={c} height={150} style={{ marginBottom: -6 }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// Aperçu d'un objet pas encore à toi : on l'essaie, puis on l'achète ou on voit comment le débloquer
function TrySheet({ g, k }) {
  const { C, setModal } = useApp();
  const [got, setGot] = useState(0);
  const me = myAvatar(), isT = g === 'skin' || g === 'amb' || g === 'ink', obj = g === 'flamme' || g === 'gemme' || g === 'coffre';
  const cfg = isT || obj ? me : { ...me, [g]: k }, price = item(g, k)[1], cond = condOf(g, k), gems = S.profil.gems || 0;
  return (
    <View>
      <View style={{ height: 230, borderRadius: rad(22), overflow: 'hidden', backgroundColor: C.skin ? C.pri : '#4F46E5', alignItems: 'center', justifyContent: isT || obj ? 'center' : 'flex-end' }}>
        {!isT && <Decor k={cfg.decor || C.scene} />}
        <PixBurst trigger={got} n={46} r={180} size={12} />
        {isT || obj ? <Pop trigger={got}><ItemArt g={g} k={k} size={isT ? 190 : 130} /></Pop> : <Avatar cfg={cfg} height={200} joy={got} style={{ marginBottom: 12 }} />}
      </View>
      <Text style={{ color: C.ink, fontSize: 24, ...T9(), marginTop: 14 }}>{got ? `${item(g, k)[0]}, à toi !` : item(g, k)[0]}</Text>
      {got ? <Btn label="Continuer" style={{ marginTop: 14 }} onPress={() => setModal(null)} /> : <View>
        {cond ? <View>
          <Text style={{ color: C.muted, fontSize: 15, fontWeight: '600', marginTop: 4 }}>{cond.txt}{cond.chest ? ' (du jour ou de la semaine).' : ` : ${cond.v.toLocaleString('fr-FR')} sur ${cond.goal.toLocaleString('fr-FR')}.`}</Text>
          {!cond.chest && <Progress value={(cond.v / cond.goal) * 100} height={9} />}
        </View> : <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}><Gem size={22} /><Text style={{ color: C.muted, fontSize: 15, fontWeight: '700' }}>{price} gemmes, tu en as {gems}.</Text></View>
          {gems < price && <Text style={{ color: C.muted, fontSize: 14, marginTop: 4 }}>Il t'en manque {price - gems}. Les quêtes et les coffres en rapportent.</Text>}
          <Btn label={`Acheter pour ${price} gemmes`} disabled={gems < price} style={{ marginTop: 14 }} onPress={() => { if (buyItem(g, k)) { setGot(1); buzz([0, 30, 60, 60]); } }} />
        </View>}
        <Btn kind="ghost" label="Fermer" style={{ marginTop: 8 }} onPress={() => setModal(null)} />
      </View>}
    </View>
  );
}

export function Perso({ slot }) {
  const { C, go, setModal } = useApp();
  const [tab, setTab] = useState(slot || 'base');
  const [joy, setJoy] = useState(0);
  const sc = useRef(null);
  useEffect(() => { if (slot) { setTab(slot); setTimeout(() => sc.current && sc.current.scrollToEnd({ animated: false }), 50); } }, [slot]);
  if (!S.profil.av) return <Starter />;
  const me = myAvatar(), st = S.settings, skin = st.skin || 'base';
  const isT = ['skin', 'ui', 'accent', 'amb', 'ink'].includes(tab);
  const cur = isT ? st[tab] || { skin: 'base', ui: '', accent: 'indigo', amb: 'bleue', ink: 'rouge' }[tab] : me[tab] || '';
  const cat = CATS.find((x) => x[1].includes(tab)) || CATS[0];
  const show = (k) => (k === 'accent' ? skin === 'base' : k === 'amb' ? skin === 'ville' : k === 'ink' ? skin === 'affiche' : TINTABLE[k] ? TINTABLE[k][1].includes(me[TINTABLE[k][0]]) : true);
  const subs = cat[1].filter(show);
  const pickTab = (k) => setTab(k);
  const tap = (k) => { if (own(tab, k)) { equip(tab, k); if (!isT) setJoy((x) => x + 1); buzz(); } else setModal(<TrySheet g={tab} k={k} />); };
  const gems = S.profil.gems || 0;
  const stage = (
    <View style={{ height: 236, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{ position: 'absolute', bottom: 6, width: 190, height: 22, borderRadius: rad(99), backgroundColor: 'rgba(0,0,0,0.22)' }} />
      <Pressable onPress={() => setJoy((x) => x + 1)} accessibilityLabel="Ton personnage"><PixBurst trigger={joy} r={110} size={9} /><Avatar cfg={me} height={216} joy={joy} style={{ marginBottom: 12 }} /></Pressable>
    </View>
  );
  const dec = me.decor || C.scene;
  const box = { borderRadius: rad(26), overflow: 'hidden', marginBottom: 14, paddingTop: 10 };
  const chips = (
    <View style={{ position: 'absolute', left: 14, right: 14, top: 12, flexDirection: 'row', justifyContent: 'space-between', zIndex: 2 }}>
      <Pressable onPress={() => go({ name: 'progres', back: 'perso' })} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(15,12,35,0.5)', borderRadius: rad(99), paddingVertical: 5, paddingHorizontal: 11 }}><StarBurst size={24} /><Text style={{ color: '#fff', ...T9() }}>Niveau {levelOf(S.profil.xp || 0)}</Text></Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(15,12,35,0.5)', borderRadius: rad(99), paddingVertical: 5, paddingHorizontal: 11 }}><Gem size={22} /><Bump value={gems}><Text style={{ color: '#fff', ...T9() }}>{gems}</Text></Bump></View>
    </View>
  );
  return (
    <View>
      {dec ? <View style={box}><Decor k={dec} />{chips}{stage}</View> : skin === 'ville' ? <ImageBackground source={VILLE[st.amb || 'bleue']} style={box} imageStyle={{ top: -60, height: 340 }}>{chips}{stage}</ImageBackground>
        : skin === 'affiche' ? <Print ink={st.ink} style={box}>{chips}{stage}</Print>
          : <View style={[box, { backgroundColor: C.pri }]}>{chips}{stage}</View>}
      <ScrollView ref={sc} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14, marginBottom: 8 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 14 }}>
        {CATS.map((c) => {
          const on = c === cat;
          return (
            <Pressable key={c[0]} onPress={() => pickTab(c[1][0])} style={{ minHeight: 42, justifyContent: 'center', paddingHorizontal: 15, borderRadius: rad(99), backgroundColor: on ? C.ink : C.card, borderWidth: 1, borderColor: on ? C.ink : C.line }}>
              <Text style={{ color: on ? C.bg : C.ink, fontWeight: '800', fontSize: 14 }}>{c[0]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {subs.length > 1 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, marginBottom: 10 }}>
        {subs.map((k) => (
          <Pressable key={k} onPress={() => pickTab(k)} style={{ minHeight: 38, justifyContent: 'center', borderBottomWidth: 3, borderColor: tab === k ? C.pri : 'transparent' }}>
            <Text style={{ color: tab === k ? C.ink : C.muted, fontWeight: '800', fontSize: 14.5 }}>{slotName(k)}</Text>
          </Pressable>
        ))}
      </View>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {Object.keys(GROUPS[tab]).map((k) => {
          const [name, price] = item(tab, k), mine = own(tab, k), on = cur === k;
          return (
            <Pressable key={k || 'rien'} onPress={() => tap(k)} accessibilityLabel={name} style={({ pressed }) => ({ width: '31.5%', backgroundColor: C.card, borderRadius: rad(18), overflow: 'hidden', borderWidth: on ? 3 : 1, borderColor: on ? C.pri : C.line, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
              <View style={{ height: isT && tab !== 'ui' && tab !== 'accent' ? 128 : 92, backgroundColor: SW[tab] && k ? SW[tab][k][0] : C.priSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {SW[tab] ? (k ? null : <Text style={{ color: C.muted, fontWeight: '800', fontSize: 13 }}>Auto</Text>) : <ItemArt g={tab} k={k} cfg={me} size={isT && tab !== 'ui' && tab !== 'accent' ? 116 : 82} />}
              </View>
              <View style={{ padding: 8, alignItems: 'center' }}>
                <Text style={{ color: C.ink, fontWeight: '800', fontSize: 13, textAlign: 'center' }} numberOfLines={2}>{name}</Text>
                {cur === k ? <Text style={{ color: C.priInk, fontSize: 12, fontWeight: '800', marginTop: 2 }}>{isT ? 'Actif' : 'Choisi'}</Text>
                  : mine ? <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>À toi</Text>
                    : typeof price === 'number' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 }}><Gem size={15} /><Text style={{ color: C.muted, fontSize: 13, fontWeight: '800' }}>{price}</Text></View>
                      : <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>{price === 'coffre' ? 'Coffre' : 'À débloquer'}</Text>}
              </View>
            </Pressable>
          );
        })}
        {Object.keys(GROUPS[tab]).length % 3 === 2 && <View style={{ width: '31.5%' }} />}
        {tab === 'skin' && <Txt muted style={{ width: '100%' }}>Le thème change toute l'appli : fonds, cartes, boutons, titres et motif.</Txt>}
        {[...Array((3 - (Object.keys(GROUPS[tab]).length % 3)) % 3)].map((_, i) => <View key={'v' + i} style={{ width: '31.5%' }} />)}
      </View>
    </View>
  );
}
