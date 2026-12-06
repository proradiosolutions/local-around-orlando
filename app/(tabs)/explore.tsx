import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AreaChips, BusinessRow, Chip, Empty } from '../../src/components/ui';
import { LINKS } from '../../src/config';
import { useData } from '../../src/data';
import { web } from '../../src/open';
import { inArea, usePrefs } from '../../src/prefs';
import { C, R } from '../../src/theme';
import { TIER_RANK } from '../../src/tiers';

export default function Explore() {
  const params = useLocalSearchParams<{ category?: string; focus?: string }>();
  const { snap, refreshing, refresh } = useData();
  const { prefs, update } = usePrefs();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>(params.category ?? 'all');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (params.category) setCat(params.category);
  }, [params.category]);
  useEffect(() => {
    if (params.focus) setTimeout(() => input.current?.focus(), 300);
  }, [params.focus]);

  const cats = useMemo(() => (snap?.categories ?? []).filter((c) => c.count > 0), [snap]);
  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);

  const results = useMemo(() => {
    if (!snap) return [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return snap.businesses
      .filter((b) => (cat === 'all' || b.categoryId === cat) && inArea(prefs.area, b.city))
      .map((b) => {
        if (!words.length) return { b, score: 0 };
        const name = b.name.toLowerCase();
        const hay = [b.name, b.categoryName, b.city, b.tagline, b.about, b.address].join(' ').toLowerCase();
        if (!words.every((w) => hay.includes(w))) return null;
        const score = words.reduce((n, w) => n + (name.includes(w) ? 3 : 0) + (name.startsWith(w) ? 2 : 0), 0);
        return { b, score };
      })
      .filter((x): x is { b: (typeof snap.businesses)[number]; score: number } => !!x)
      // paid placement first, then relevance, then name
      .sort((x, y) => TIER_RANK[x.b.tier] - TIER_RANK[y.b.tier] || y.score - x.score || x.b.name.localeCompare(y.b.name))
      .map((x) => x.b);
  }, [snap, q, cat, prefs.area]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={st.top}>
        <View style={st.search}>
          <Ionicons name="search" size={18} color={C.muted} />
          <TextInput
            ref={input}
            value={q}
            onChangeText={setQ}
            placeholder="Search local businesses"
            placeholderTextColor="#8A97AB"
            style={st.input}
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 10 }}>
          <Chip label="All categories" on={cat === 'all'} onPress={() => setCat('all')} />
          {cats.map((c) => (
            <Chip key={c.id} label={c.name} on={cat === c.id} onPress={() => setCat(c.id)} />
          ))}
        </ScrollView>
        <View style={{ paddingTop: 8 }}>
          <AreaChips areas={snap?.areas ?? []} value={prefs.area} onChange={(a) => update({ area: a })} />
        </View>
      </View>
      <FlatList
        data={results}
        keyExtractor={(b) => b.id}
        renderItem={({ item }) => <BusinessRow b={item} cat={catById.get(item.categoryId)} />}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <Text style={st.count}>
            {results.length} {results.length === 1 ? 'business' : 'businesses'}
            {prefs.area !== 'all' ? ` in ${prefs.area}` : ''}
          </Text>
        }
        ListEmptyComponent={
          <Empty
            icon="search"
            title="No matches"
            body={prefs.area !== 'all' ? `Try “All areas” or a different word.` : 'Try a different word or category.'}
            action="Know a business? Add it"
            onAction={() => web(LINKS.join)}
          />
        }
      />
    </View>
  );
}

const st = StyleSheet.create({
  top: { backgroundColor: C.white, paddingTop: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, height: 46, borderRadius: R.pill, backgroundColor: C.bg, paddingHorizontal: 14, borderWidth: 1.5, borderColor: '#DFE7F1' },
  input: { flex: 1, fontSize: 16, color: C.ink },
  count: { marginHorizontal: 16, marginBottom: 10, color: C.muted, fontWeight: '700' },
});
