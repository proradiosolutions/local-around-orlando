import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, BusinessRow, Empty, Img } from '../../src/components/ui';
import { useData } from '../../src/data';
import { fmtDay } from '../../src/dates';
import { call, directions, share } from '../../src/open';
import { C, R } from '../../src/theme';

export default function SpecialScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { special, business } = useData();
  const sp = special(String(id));
  if (!sp) return <Empty icon="pricetag-outline" title="This special has ended" body="See today’s deals from local businesses." action="All specials" onAction={() => router.replace('/deals')} />;
  const biz = sp.businessId ? business(sp.businessId) : undefined;
  const place = sp.location || [sp.venue, sp.city].filter(Boolean).join(', ');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={st.top}>
        <Img uri={sp.image} style={st.img} icon="pricetag" color={C.coral} label={sp.businessName} contain />
        <Text style={st.biz}>{sp.businessName}</Text>
        <Text style={st.title}>{sp.title}</Text>
        {sp.expires ? <Text style={st.exp}>Good through {fmtDay(sp.expires, { month: 'long', day: 'numeric', year: 'numeric' })}</Text> : null}
      </View>
      <View style={st.acts}>
        {biz?.phone ? <ActionButton icon="call" label="Call" primary onPress={() => call(biz.phone)} /> : null}
        {place ? <ActionButton icon="navigate" label="Directions" onPress={() => directions(`${sp.businessName}, ${place}`, biz?.lat, biz?.lon)} /> : null}
        <ActionButton icon="share-social" label="Share" onPress={() => share(sp.title, sp.webUrl)} />
      </View>
      {sp.description ? <Text style={st.desc}>{sp.description}</Text> : null}
      {biz ? (
        <>
          <Text style={st.h}>From</Text>
          <BusinessRow b={biz} />
        </>
      ) : null}
      <Text style={st.note}>Show this screen when you order. Specials can change, so please confirm with the business.</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  top: { alignItems: 'center', padding: 20, paddingTop: 26, backgroundColor: C.white, borderBottomLeftRadius: R.lg, borderBottomRightRadius: R.lg, gap: 6 },
  img: { width: 120, height: 120, borderRadius: 24, borderWidth: 1, borderColor: C.line, marginBottom: 8 },
  biz: { color: C.coral, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 },
  title: { fontSize: 25, fontWeight: '900', color: C.ink, textAlign: 'center', lineHeight: 30 },
  exp: { color: C.muted, fontWeight: '600' },
  acts: { flexDirection: 'row', gap: 8, padding: 16 },
  desc: { paddingHorizontal: 16, fontSize: 15.5, lineHeight: 23, color: C.ink },
  h: { marginHorizontal: 16, marginTop: 20, marginBottom: 8, fontWeight: '800', color: C.muted, textTransform: 'uppercase', fontSize: 12.5 },
  note: { marginHorizontal: 20, marginTop: 14, color: C.muted, fontSize: 12.5, textAlign: 'center' },
});
