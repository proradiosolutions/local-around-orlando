import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AreaChips, Banner, BusinessRow, Empty, EventCard, SectionHeader, SpecialCard } from '../../src/components/ui';
import { LINKS } from '../../src/config';
import { useData } from '../../src/data';
import { addDays, fmtDay, orlandoNow, overlaps, today } from '../../src/dates';
import { syncPush } from '../../src/notifications';
import { web } from '../../src/open';
import { inArea, usePrefs } from '../../src/prefs';
import { C, R, catStyle, shadow } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function Home() {
  const insets = useSafeAreaInsets();
  const { snap, status, error, refreshing, refresh } = useData();
  const { prefs, update } = usePrefs();
  const area = prefs.area;

  const v = useMemo(() => {
    if (!snap) return null;
    const t = today();
    const week = addDays(t, 7);
    const ev = snap.events.filter((e) => inArea(area, e.city));
    const happening = ev.filter((e) => overlaps(e.start, e.end, t, t));
    const upcoming = happening.length >= 3 ? happening : ev.filter((e) => overlaps(e.start, e.end, t, week));
    const specials = snap.specials.filter((x) => inArea(area, x.city));
    const featured = snap.businesses.filter((b) => (b.tier === 'partner' || b.tier === 'featured') && inArea(area, b.city));
    const cats = snap.categories.filter((c) => c.count > 0 && c.slug !== 'local-business');
    return { happening, upcoming: upcoming.slice(0, 10), specials: specials.slice(0, 10), featured: featured.slice(0, 6), cats, stories: snap.stories.slice(0, 5) };
  }, [snap, area]);

  if (!snap) {
    return (
      <View style={[st.center, { paddingTop: insets.top }]}>
        {status === 'loading' ? <ActivityIndicator color={C.blue} size="large" /> : <Empty icon="cloud-offline" title="Can’t reach the guide" body={error} action="Try again" onAction={refresh} />}
      </View>
    );
  }

  const greet = (() => {
    const h = Number(orlandoNow().slice(11, 13)); // Orlando time, not the phone's
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.white} />}
    >
      <LinearGradient colors={[C.navy, '#0A1A4A']} style={[st.hero, { paddingTop: insets.top + 14 }]}>
        <View style={st.brand}>
          <Image source={require('../../assets/pin.png')} style={st.pin} contentFit="contain" />
          <View style={{ flex: 1 }}>
            <Text style={st.brandT}>Local Around Orlando</Text>
            <Text style={st.brandS}>Good things are closer than you think</Text>
          </View>
        </View>
        <Text style={st.greet}>
          {greet}, {area === 'all' ? 'Orlando' : area}
        </Text>
        <Text style={st.date}>{fmtDay(today(), { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
        <Pressable style={st.search} onPress={() => router.push('/explore?focus=1')} accessibilityRole="search">
          <Ionicons name="search" size={18} color={C.muted} />
          <Text style={st.searchT}>Search restaurants, plumbers, things to do…</Text>
        </Pressable>
      </LinearGradient>

      <View style={{ marginTop: 14 }}>
        <AreaChips areas={snap.areas} value={area} onChange={(a) => update({ area: a })} />
      </View>
      {error ? <Banner tone="warn" text={error} /> : null}

      {!prefs.askedPush ? (
        <View style={st.notify}>
          <Ionicons name="notifications" size={22} color={C.navy} />
          <View style={{ flex: 1 }}>
            <Text style={st.notifyT}>Never miss what’s happening</Text>
            <Text style={st.notifyB}>New events, fresh specials and weekend picks{area === 'all' ? '' : ` in ${area}`}.</Text>
          </View>
          <View style={{ gap: 6 }}>
            <Pressable
              style={st.notifyBtn}
              onPress={async () => {
                const ok = await syncPush({ enabled: true, area, topics: prefs.topics, ask: true });
                update({ askedPush: true, notify: ok });
              }}
            >
              <Text style={st.notifyBtnT}>Turn on</Text>
            </Pressable>
            <Pressable onPress={() => update({ askedPush: true })} hitSlop={8}>
              <Text style={st.notifyLater}>Not now</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <SectionHeader icon="calendar" title={v!.happening.length >= 3 ? 'Happening today' : 'Coming up this week'} action="All events" onAction={() => router.push('/events')} />
      {v!.upcoming.length ? (
        <FlatList
          horizontal
          data={v!.upcoming}
          keyExtractor={(e) => e.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 6 }}
          renderItem={({ item }) => <EventCard e={item} wide />}
        />
      ) : (
        <Empty icon="calendar-outline" title="Nothing listed yet" body="See everything coming up around town." action="Browse events" onAction={() => router.push('/events')} />
      )}

      <SectionHeader icon="grid" title="Who to call" action="Directory" onAction={() => router.push('/explore')} />
      <View style={st.grid}>
        {v!.cats.map((c) => {
          const cs = catStyle(c.slug);
          return (
            <Pressable key={c.id} style={st.cat} onPress={() => router.push(`/explore?category=${c.id}`)}>
              <View style={[st.catIcon, { backgroundColor: cs.color }]}>
                <Ionicons name={cs.icon as IconName} size={22} color={C.white} />
              </View>
              <Text style={st.catT} numberOfLines={2}>
                {c.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SectionHeader icon="pricetags" title="Eat, drink & deals" action="All specials" onAction={() => router.push('/deals')} />
      {v!.specials.length ? (
        <FlatList
          horizontal
          data={v!.specials}
          keyExtractor={(x) => x.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 6 }}
          renderItem={({ item }) => <SpecialCard sp={item} wide />}
        />
      ) : (
        <Empty icon="pricetag-outline" title="No specials here yet" body="Local restaurants and shops post their deals here." />
      )}

      {v!.featured.length ? (
        <>
          <SectionHeader icon="star" title="Local favorites" action="See all" onAction={() => router.push('/explore')} />
          {v!.featured.map((b) => (
            <BusinessRow key={b.id} b={b} cat={snap.categories.find((c) => c.id === b.categoryId)} />
          ))}
        </>
      ) : null}

      {v!.stories.length ? (
        <>
          <SectionHeader icon="newspaper" title="Local stories" />
          {v!.stories.map((x) => (
            <Pressable key={x.id} style={st.story} onPress={() => web(x.webUrl)}>
              {x.image ? <Image source={{ uri: x.image }} style={st.storyImg} contentFit="cover" /> : null}
              <View style={{ flex: 1, padding: 12, gap: 4 }}>
                <Text style={st.storyT} numberOfLines={2}>
                  {x.title}
                </Text>
                <Text style={st.storyE} numberOfLines={2}>
                  {x.excerpt}
                </Text>
              </View>
            </Pressable>
          ))}
        </>
      ) : null}

      <LinearGradient colors={[C.blue, '#0A3F8F']} style={st.cta}>
        <Text style={st.ctaT}>Own a local business?</Text>
        <Text style={st.ctaB}>Get found by Orlando neighbors. Listings start free, and Featured members rank first.</Text>
        <Pressable style={st.ctaBtn} onPress={() => web(LINKS.join)}>
          <Text style={st.ctaBtnT}>Add your business</Text>
          <Ionicons name="arrow-forward" size={16} color={C.ink} />
        </Pressable>
      </LinearGradient>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  hero: { paddingHorizontal: 18, paddingBottom: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  pin: { width: 34, height: 42 },
  brandT: { color: C.white, fontSize: 18, fontWeight: '900' },
  brandS: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  greet: { color: C.white, fontSize: 28, fontWeight: '900' },
  date: { color: C.teal, fontWeight: '700', marginTop: 2, fontSize: 15 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, height: 50, borderRadius: R.pill, backgroundColor: C.white, paddingHorizontal: 16 },
  searchT: { color: C.muted, fontSize: 15, flex: 1 },
  notify: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: 16, marginBottom: 0, padding: 14, borderRadius: R.md, backgroundColor: '#DFFBF4', borderWidth: 1, borderColor: '#A6F0DF' },
  notifyT: { fontWeight: '800', color: C.navy, fontSize: 15 },
  notifyB: { color: C.ink, fontSize: 13, marginTop: 2 },
  notifyBtn: { backgroundColor: C.navy, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 8 },
  notifyBtnT: { color: C.white, fontWeight: '800', fontSize: 13 },
  notifyLater: { color: C.muted, fontSize: 12, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  cat: { width: '25%', alignItems: 'center', paddingHorizontal: 4, marginBottom: 14 },
  catIcon: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', ...shadow },
  catT: { marginTop: 6, fontSize: 12, fontWeight: '700', color: C.ink, textAlign: 'center' },
  story: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, backgroundColor: C.card, borderRadius: R.md, overflow: 'hidden', ...shadow },
  storyImg: { width: 110, minHeight: 92 },
  storyT: { fontWeight: '800', color: C.ink, fontSize: 15 },
  storyE: { color: C.muted, fontSize: 13 },
  cta: { margin: 16, marginTop: 28, padding: 20, borderRadius: R.lg },
  ctaT: { color: C.white, fontSize: 20, fontWeight: '900' },
  ctaB: { color: 'rgba(255,255,255,0.88)', marginTop: 6, lineHeight: 20 },
  ctaBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 14, backgroundColor: C.gold, borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 11 },
  ctaBtnT: { color: C.ink, fontWeight: '800' },
});
