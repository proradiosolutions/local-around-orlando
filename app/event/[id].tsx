import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, BusinessRow, Empty, Img } from '../../src/components/ui';
import { useData } from '../../src/data';
import { fmtDay, whenLabel } from '../../src/dates';
import { directions, share, web } from '../../src/open';
import { C, R } from '../../src/theme';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { event, business } = useData();
  const e = event(String(id));
  if (!e) return <Empty icon="calendar-outline" title="This event has ended" body="See what else is coming up around town." action="All events" onAction={() => router.replace('/events')} />;
  const host = e.businessId ? business(e.businessId) : undefined;
  const multi = e.end && e.end.slice(0, 10) !== e.start.slice(0, 10);
  const dateLine = multi
    ? `${fmtDay(e.start, { weekday: 'short', month: 'short', day: 'numeric' })} – ${fmtDay(e.end, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}`
    : fmtDay(e.start, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const timeLine = [e.startTime, e.endTime].filter(Boolean).join(' – ');
  const place = [e.venue, e.location].filter(Boolean).join(', ');

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => share(e.title, e.webUrl)} hitSlop={10} accessibilityLabel="Share">
              <Ionicons name="share-outline" size={22} color={C.blue} />
            </Pressable>
          ),
        }}
      />
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 40 }}>
        <Img uri={e.image} style={st.img} icon="calendar" color={C.blue} backdrop />
        <View style={st.body}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Text style={st.when}>{whenLabel(e.start, e.end, e.startTime)}</Text>
            {e.free ? <Text style={st.free}>FREE</Text> : null}
          </View>
          <Text style={st.title}>{e.title}</Text>

          <View style={st.card}>
            <View style={st.line}>
              <Ionicons name="calendar" size={18} color={C.blue} />
              <View style={{ flex: 1 }}>
                <Text style={st.lineT}>{dateLine}</Text>
                {timeLine ? <Text style={st.lineS}>{timeLine}</Text> : null}
              </View>
            </View>
            {place ? (
              <Pressable style={[st.line, st.top]} onPress={() => directions(place)}>
                <Ionicons name="location" size={18} color={C.coral} />
                <View style={{ flex: 1 }}>
                  <Text style={st.lineT}>{e.venue || e.city}</Text>
                  {e.location ? <Text style={st.lineS}>{e.location}</Text> : null}
                </View>
                <Ionicons name="chevron-forward" size={15} color={C.muted} />
              </Pressable>
            ) : null}
          </View>

          <View style={st.acts}>
            {place ? <ActionButton icon="navigate" label="Directions" primary onPress={() => directions(place)} /> : null}
            {e.organizerUrl ? <ActionButton icon="open-outline" label="Organizer" onPress={() => web(e.organizerUrl)} /> : null}
            <ActionButton icon="share-social" label="Share" onPress={() => share(e.title, e.webUrl)} />
          </View>

          {e.description ? <Text style={st.desc}>{e.description}</Text> : null}
          {e.tags.length ? <Text style={st.tags}>{e.tags.map((t) => '#' + t.replace(/\s+/g, '')).join('  ')}</Text> : null}
        </View>
        {host ? (
          <>
            <Text style={st.hostH}>Hosted by</Text>
            <BusinessRow b={host} />
          </>
        ) : null}
        <Text style={st.note}>Details can change. Please confirm with the organizer before you go.</Text>
      </ScrollView>
    </>
  );
}

const st = StyleSheet.create({
  img: { width: '100%', height: 230 },
  body: { padding: 16, gap: 12 },
  when: { color: C.blue, fontWeight: '800', fontSize: 14 },
  free: { backgroundColor: C.teal, color: C.navy, fontWeight: '900', fontSize: 11, paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill, overflow: 'hidden' },
  title: { fontSize: 26, fontWeight: '900', color: C.ink, lineHeight: 31 },
  card: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  line: { flexDirection: 'row', gap: 12, padding: 14, alignItems: 'center' },
  top: { borderTopWidth: 1, borderTopColor: C.line },
  lineT: { fontSize: 15.5, fontWeight: '700', color: C.ink },
  lineS: { fontSize: 14, color: C.muted, marginTop: 2 },
  acts: { flexDirection: 'row', gap: 8 },
  desc: { fontSize: 15.5, lineHeight: 23, color: C.ink },
  tags: { color: C.blue, fontWeight: '600' },
  hostH: { marginHorizontal: 16, marginBottom: 8, marginTop: 6, fontWeight: '800', color: C.muted, textTransform: 'uppercase', fontSize: 12.5 },
  note: { marginHorizontal: 16, marginTop: 10, color: C.muted, fontSize: 12.5, textAlign: 'center' },
});
