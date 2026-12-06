import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { AreaChips, Chip, Empty, EventCard } from '../../src/components/ui';
import { LINKS } from '../../src/config';
import { useData } from '../../src/data';
import { addDays, fmtDay, overlaps, today, weekendRange } from '../../src/dates';
import { web } from '../../src/open';
import { inArea, usePrefs } from '../../src/prefs';
import { C } from '../../src/theme';
import type { Event } from '../../src/types';

type Range = 'today' | 'week' | 'weekend' | 'all' | 'free';
const RANGES: { id: Range; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'week', label: 'Next 7 days' },
  { id: 'all', label: 'All upcoming' },
  { id: 'free', label: 'Free' },
];

export default function Events() {
  const params = useLocalSearchParams<{ range?: Range }>();
  const { snap, refreshing, refresh } = useData();
  const { prefs, update } = usePrefs();
  const [range, setRange] = useState<Range>(params.range ?? 'week');
  useEffect(() => {
    if (params.range) setRange(params.range);
  }, [params.range]);

  const sections = useMemo(() => {
    if (!snap) return [];
    const t = today();
    let from = t;
    let to = '9999-12-31';
    if (range === 'today') to = t;
    if (range === 'week') to = addDays(t, 6);
    if (range === 'weekend') [from, to] = weekendRange();
    const list = snap.events.filter((e) => inArea(prefs.area, e.city) && overlaps(e.start, e.end, from, to) && (range !== 'free' || e.free));
    // group by the first day the event is "on" within the chosen window
    const groups = new Map<string, Event[]>();
    for (const e of list) {
      const s = e.start.slice(0, 10);
      const key = s < from ? from : s;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(e);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, data]) => ({
        title: day === t ? 'Today' : day === addDays(t, 1) ? 'Tomorrow' : fmtDay(day, { weekday: 'long', month: 'long', day: 'numeric' }),
        data,
      }));
  }, [snap, range, prefs.area]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={st.top}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {RANGES.map((r) => (
            <Chip key={r.id} label={r.label} on={range === r.id} onPress={() => setRange(r.id)} />
          ))}
        </ScrollView>
        <View style={{ paddingTop: 8 }}>
          <AreaChips areas={snap?.areas ?? []} value={prefs.area} onChange={(a) => update({ area: a })} />
        </View>
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled
        renderSectionHeader={({ section }) => <Text style={st.day}>{section.title}</Text>}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
            <EventCard e={item} />
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListEmptyComponent={
          <View style={{ marginTop: 16 }}>
            <Empty icon="calendar-outline" title="No events in this window" body="Try a wider date range or all areas." action="Submit an event" onAction={() => web(LINKS.submit)} />
          </View>
        }
      />
    </View>
  );
}

const st = StyleSheet.create({
  top: { backgroundColor: C.white, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  day: { backgroundColor: C.bg, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, fontSize: 17, fontWeight: '900', color: C.ink },
});
