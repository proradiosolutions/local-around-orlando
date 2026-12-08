import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { LINKS } from '../../src/config';
import { useData } from '../../src/data';
import { relTime } from '../../src/dates';
import { syncPush } from '../../src/notifications';
import { web } from '../../src/open';
import { usePrefs, type Topic } from '../../src/prefs';
import { C, R } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TOPICS: { id: Topic; label: string; hint: string }[] = [
  { id: 'events', label: 'New events', hint: 'When something new is added near you' },
  { id: 'specials', label: 'New specials', hint: 'Happy hours, lunch deals and coupons' },
  { id: 'weekend', label: 'Weekend picks', hint: 'Friday morning round-up' },
];

function Row({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [st.row, pressed && { backgroundColor: '#F1F5FA' }]} onPress={onPress}>
      <Ionicons name={icon} size={20} color={C.blue} />
      <Text style={st.rowT}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={C.muted} />
    </Pressable>
  );
}

export default function More() {
  const { prefs, update } = usePrefs();
  const { snap, refresh } = useData();
  const [busy, setBusy] = useState(false);

  const setNotify = async (on: boolean, topics = prefs.topics) => {
    setBusy(true);
    const ok = await syncPush({ enabled: on, area: prefs.area, topics, ask: on });
    setBusy(false);
    if (on && !ok) {
      Alert.alert('Notifications are off', 'Allow notifications for Local Around Orlando in your phone’s Settings to get alerts.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
    }
    update({ notify: on && ok, askedPush: true, topics });
  };

  const toggleTopic = (t: Topic, on: boolean) => {
    const topics = on ? [...new Set([...prefs.topics, t])] : prefs.topics.filter((x) => x !== t);
    if (prefs.notify) setNotify(topics.length > 0, topics);
    else update({ topics });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={st.h}>Notifications</Text>
      <View style={st.card}>
        <View style={st.sw}>
          <View style={{ flex: 1 }}>
            <Text style={st.swT}>Allow notifications</Text>
            <Text style={st.swH}>{prefs.area === 'all' ? 'For all areas' : `Only for ${prefs.area}. Change your area on the Home tab.`}</Text>
          </View>
          <Switch value={prefs.notify} disabled={busy} onValueChange={(v) => setNotify(v)} trackColor={{ true: C.tealDark }} />
        </View>
        {TOPICS.map((t) => (
          <View key={t.id} style={[st.sw, st.top]}>
            <View style={{ flex: 1 }}>
              <Text style={[st.swT, !prefs.notify && { color: C.muted }]}>{t.label}</Text>
              <Text style={st.swH}>{t.hint}</Text>
            </View>
            <Switch value={prefs.topics.includes(t.id)} disabled={busy || !prefs.notify} onValueChange={(v) => toggleTopic(t.id, v)} trackColor={{ true: C.tealDark }} />
          </View>
        ))}
      </View>

      <Text style={st.h}>For businesses</Text>
      <View style={st.card}>
        <Row icon="storefront" label="Add or claim your business" onPress={() => web(LINKS.join)} />
        <Row icon="megaphone" label="Submit an event or special" onPress={() => web(LINKS.submit)} />
      </View>

      <Text style={st.h}>Local Around Orlando</Text>
      <View style={st.card}>
        <Row icon="mail" label="Get Local Around Orlando Weekly" onPress={() => web(LINKS.newsletter)} />
        <Row icon="information-circle" label="About us" onPress={() => web(LINKS.about)} />
        <Row icon="mail" label="Contact us" onPress={() => web(LINKS.contact)} />
        <Row icon="shield-checkmark" label="Privacy policy" onPress={() => web(LINKS.privacy)} />
        <Row icon="refresh" label="Refresh the guide" onPress={refresh} />
      </View>

      <Text style={st.foot}>
        Version {Constants.expoConfig?.version ?? '1.0.0'}
        {snap ? ` · Updated ${relTime(snap.generatedAt)}` : ''}
        {'\n'}Listings, events and specials come from localaroundorlando.com.
      </Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  h: { fontSize: 13, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 18, marginBottom: 8, marginLeft: 4 },
  card: { backgroundColor: C.card, borderRadius: R.md, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  sw: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  top: { borderTopWidth: 1, borderTopColor: C.line },
  swT: { fontSize: 16, fontWeight: '700', color: C.ink },
  swH: { fontSize: 13, color: C.muted, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 52, borderBottomWidth: 1, borderBottomColor: C.line },
  rowT: { flex: 1, fontSize: 16, color: C.ink, fontWeight: '600' },
  foot: { marginTop: 24, textAlign: 'center', color: C.muted, fontSize: 12.5, lineHeight: 19 },
});
