// 🧍 Écran « Perso » : personnage, tenues, compagnon et thèmes de l'appli.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, ImageBackground } from 'react-native';
import { useApp, Txt, Btn, Progress } from './ui';
import { S, commit } from './store';
import { Avatar, AvatarPic, myAvatar, DEF } from './avatar';
import { SLOTS, GROUPS, item, own, condOf, equip, buyItem } from './shop';
import { ItemArt, VILLE, Print } from './item-art';
import { Gem, StarBurst } from './juice';
import { levelOf } from './progress';
import { SKIN, HAIR, TINT } from './pixel';

const PRE = [
  {}, { base: 'degrade', hair: 'noir', peau: 'e', haut: 'tshirt', teinte: 'bleu', bas: 'jogging' }, { base: 'long', hair: 'blond', peau: 'a', teinte: 'vert' },
  { base: 'tresses', hair: 'noir', peau: 'd', haut: 'tshirt', teinte: 'rouge' }, { base: 'boucle', hair: 'chatain', peau: 'b', teinte: 'bleu', bas: 'jogging' }, { base: 'chignon', hair: 'roux', peau: 'a', haut: 'tshirt', teinte: 'ambre' },
].map((x) => ({ ...DEF, ...x }));
const SW = { hair: HAIR, peau: SKIN, teinte: TINT };

// Premier choix : six modèles de départ, tout se change ensuite
export function Starter() {
  const { C, go } = useApp();
  return (
    <View>
      <Text style={{ color: C.ink, fontSize: 24, fontWeight: '900' }}>Choisis ton personnage</Text>
      <Txt muted style={{ marginTop: 4, marginBottom: 12 }}>Coiffure, peau et vêtements se changent juste après.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {PRE.map((c, i) => (
          <Pressable key={i} onPress={() => { S.profil.av = c; commit(); go({ name: 'perso' }); }} style={({ pressed }) => ({ width: '31.5%', backgroundColor: ['#4F46E5', '#E0851B', '#2A9A7E', '#D0447A', '#2F6FDB', '#7B4FD1'][i], borderRadius: 20, paddingTop: 14, alignItems: 'center', overflow: 'hidden', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <AvatarPic cfg={c} height={150} style={{ marginBottom: -6 }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Perso({ slot }) {
  const { C, go } = useApp();
  const [tab, setTab] = useState(slot || 'base');
  const [tr, setTr] = useState(null); // objet essayé mais pas encore à toi
  const [joy, setJoy] = useState(0);
  const sc = useRef(null);
  useEffect(() => { if (slot) { setTab(slot); setTimeout(() => sc.current && sc.current.scrollToEnd({ animated: false }), 50); } }, [slot]);
  if (!S.profil.av) return <Starter />;
  const me = myAvatar(), st = S.settings, skin = st.skin || 'base';
  const isT = tab === 'skin' || tab === 'amb' || tab === 'ink';
  const cur = isT ? st[tab] || { skin: 'base', amb: 'bleue', ink: 'rouge' }[tab] : me[tab];
  const cfg = tr && !isT ? { ...me, [tab]: tr } : me;
  const tabs = [...SLOTS.map(([k, l]) => [k, l]), ['skin', 'Thème'], ...(skin === 'ville' ? [['amb', 'Ambiance']] : []), ...(skin === 'affiche' ? [['ink', 'Encres']] : [])];
  const sel = tr !== null ? tr : cur;
  const tap = (k) => { if (own(tab, k)) { setTr(null); equip(tab, k); if (!isT) setJoy((x) => x + 1); } else setTr(k); };
  const pr = tr !== null ? item(tab, tr) : null, cond = tr !== null ? condOf(tab, tr) : null, gems = S.profil.gems || 0;
  const stage = (
    <View style={{ height: 236, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{ position: 'absolute', bottom: 6, width: 190, height: 22, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.22)' }} />
      <Pressable onPress={() => setJoy((x) => x + 1)} accessibilityLabel="Ton personnage"><Avatar cfg={cfg} height={216} joy={joy} style={{ marginBottom: 12 }} /></Pressable>
    </View>
  );
  const box = { borderRadius: 26, overflow: 'hidden', marginBottom: 14, paddingTop: 10 };
  const chips = (
    <View style={{ position: 'absolute', left: 14, right: 14, top: 12, flexDirection: 'row', justifyContent: 'space-between', zIndex: 2 }}>
      <Pressable onPress={() => go({ name: 'progres', back: 'perso' })} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 99, paddingVertical: 5, paddingHorizontal: 11 }}><StarBurst size={24} /><Text style={{ color: '#fff', fontWeight: '900' }}>Niveau {levelOf(S.profil.xp || 0)}</Text></Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 99, paddingVertical: 5, paddingHorizontal: 11 }}><Gem size={22} /><Text style={{ color: '#fff', fontWeight: '900' }}>{gems}</Text></View>
    </View>
  );
  return (
    <View>
      {skin === 'ville' ? <ImageBackground source={VILLE[st.amb || 'bleue']} style={box} imageStyle={{ top: -60, height: 340 }}>{chips}{stage}</ImageBackground>
        : skin === 'affiche' ? <Print ink={st.ink} style={box}>{chips}{stage}</Print>
          : <View style={[box, { backgroundColor: C.pri }]}>{chips}{stage}</View>}
      <ScrollView ref={sc} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14, marginBottom: 12 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 14 }}>
        {tabs.map(([k, l]) => (
          <Pressable key={k} onPress={() => { setTab(k); setTr(null); }} style={{ minHeight: 42, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 99, backgroundColor: tab === k ? C.ink : C.card, borderWidth: 1, borderColor: tab === k ? C.ink : C.line }}>
            <Text style={{ color: tab === k ? C.bg : C.ink, fontWeight: '800', fontSize: 14 }}>{l}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {pr && (
        <View style={{ backgroundColor: C.priSoft, borderRadius: 18, padding: 14, marginBottom: 12 }}>
          <Text style={{ color: C.ink, fontWeight: '900', fontSize: 17 }}>{pr[0]}</Text>
          {cond ? <View>
            <Text style={{ color: C.muted, marginTop: 2, fontSize: 14, fontWeight: '600' }}>{cond.txt}{cond.chest ? ' (jour ou semaine).' : ` · ${cond.v.toLocaleString('fr-FR')}/${cond.goal.toLocaleString('fr-FR')}`}</Text>
            {!cond.chest && <Progress value={(cond.v / cond.goal) * 100} height={7} />}
          </View> : gems >= pr[1]
            ? <Btn label={`Acheter pour ${pr[1]} gemmes`} style={{ marginTop: 10 }} onPress={() => { if (buyItem(tab, tr)) { setTr(null); setJoy((x) => x + 1); } }} />
            : <Text style={{ color: C.muted, marginTop: 2, fontSize: 14, fontWeight: '600' }}>{pr[1]} gemmes. Il t'en manque {pr[1] - gems} : les quêtes en rapportent.</Text>}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {Object.keys(GROUPS[tab]).map((k) => {
          const [name, price] = item(tab, k), mine = own(tab, k), on = sel === k;
          return (
            <Pressable key={k || 'rien'} onPress={() => tap(k)} accessibilityLabel={name} style={({ pressed }) => ({ width: '31.5%', backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: on ? 3 : 1, borderColor: on ? C.pri : C.line, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
              <View style={{ height: isT ? 128 : 92, backgroundColor: SW[tab] ? SW[tab][k][0] : C.priSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {SW[tab] ? null : <ItemArt g={tab} k={k} cfg={me} size={isT ? 116 : 82} />}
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
        {[...Array((3 - (Object.keys(GROUPS[tab]).length % 3)) % 3)].map((_, i) => <View key={'v' + i} style={{ width: '31.5%' }} />)}
      </View>
    </View>
  );
}
