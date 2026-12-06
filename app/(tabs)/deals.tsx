import React, { useMemo } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { AreaChips, Empty, SpecialCard } from '../../src/components/ui';
import { LINKS } from '../../src/config';
import { useData } from '../../src/data';
import { web } from '../../src/open';
import { inArea, usePrefs } from '../../src/prefs';
import { C } from '../../src/theme';

export default function Deals() {
  const { snap, refreshing, refresh } = useData();
  const { prefs, update } = usePrefs();
  const list = useMemo(() => (snap?.specials ?? []).filter((x) => inArea(prefs.area, x.city)), [snap, prefs.area]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={st.top}>
        <AreaChips areas={snap?.areas ?? []} value={prefs.area} onChange={(a) => update({ area: a })} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(x) => x.id}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
            <SpecialCard sp={item} />
          </View>
        )}
        ListHeaderComponent={<Text style={st.h}>Happy hours, lunch deals and specials from local businesses.</Text>}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListEmptyComponent={<Empty icon="pricetag-outline" title="No specials here yet" body="Business owners can post specials from their listing." action="Post a special" onAction={() => web(LINKS.postSpecial)} />}
      />
    </View>
  );
}

const st = StyleSheet.create({
  top: { backgroundColor: C.white, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  h: { margin: 16, marginBottom: 12, color: C.muted, fontSize: 14 },
});
