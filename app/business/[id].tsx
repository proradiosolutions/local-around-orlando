import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, Empty, EventCard, Img, SpecialCard, TierBadge } from '../../src/components/ui';
import { useData } from '../../src/data';
import { call, directions, share, web } from '../../src/open';
import { C, R, catStyle, shadow } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Service businesses get "Request a quote" (same rule as the website)
const SERVICE_CATS = new Set(['home-services-1', 'professional-services', 'pet-services', 'health-wellness-1']);

export default function BusinessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { snap, business } = useData();
  const b = business(String(id));
  const cat = snap?.categories.find((c) => c.id === b?.categoryId);
  const cs = catStyle(cat?.slug);

  const related = useMemo(() => {
    if (!snap || !b) return { specials: [], events: [] };
    return {
      specials: snap.specials.filter((x) => x.businessId === b.id),
      events: snap.events.filter((x) => x.businessId === b.id),
    };
  }, [snap, b]);

  if (!b) {
    return <Empty icon="storefront-outline" title="Business not found" body="It may have been removed from the directory." action="Back to directory" onAction={() => router.replace('/explore')} />;
  }

  const fullAddress = [b.address, b.city, 'FL', b.zip].filter(Boolean).join(', ');
  const isService = cat ? SERVICE_CATS.has(cat.slug) : false;
  const links: { icon: IconName; label: string; url: string }[] = [
    b.website && { icon: 'globe-outline' as IconName, label: 'Website', url: b.website },
    b.bookingLink && { icon: 'calendar-outline' as IconName, label: 'Book online', url: b.bookingLink },
    b.social.facebook && { icon: 'logo-facebook' as IconName, label: 'Facebook', url: b.social.facebook },
    b.social.instagram && { icon: 'logo-instagram' as IconName, label: 'Instagram', url: b.social.instagram },
    b.social.tiktok && { icon: 'logo-tiktok' as IconName, label: 'TikTok', url: b.social.tiktok },
    b.social.youtube && { icon: 'logo-youtube' as IconName, label: 'YouTube', url: b.social.youtube },
  ].filter(Boolean) as { icon: IconName; label: string; url: string }[];

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable onPress={() => share(b.name, b.webUrl)} hitSlop={10} accessibilityLabel="Share">
              <Ionicons name="share-outline" size={22} color={C.blue} />
            </Pressable>
          ),
        }}
      />
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={[st.hero, { backgroundColor: cs.color }]}>
          <Img uri={b.image} style={st.logo} icon={cs.icon} color={cs.color} label={b.name} contain />
        </View>
        <View style={st.head}>
          <TierBadge tier={b.tier} />
          <Text style={st.name}>{b.name}</Text>
          <Text style={st.meta}>{[b.categoryName, b.city].filter(Boolean).join(' · ')}</Text>
          {b.tagline ? <Text style={st.tag}>“{b.tagline}”</Text> : null}
        </View>

        <View style={st.acts}>
          {b.phone ? <ActionButton icon="call" label="Call" primary onPress={() => call(b.phone)} /> : null}
          {b.address || b.lat ? <ActionButton icon="navigate" label="Directions" onPress={() => directions(`${b.name}, ${fullAddress}`, b.lat, b.lon)} /> : null}
          <ActionButton
            icon={isService ? 'clipboard' : 'chatbubble-ellipses'}
            label={isService ? 'Get a quote' : 'Message'}
            onPress={() => web(b.webUrl + '/connect')}
          />
        </View>

        {b.claimUrl ? (
          <Pressable style={st.claim} onPress={() => web(b.claimUrl)}>
            <Ionicons name="shield-checkmark" size={22} color={C.navy} />
            <View style={{ flex: 1 }}>
              <Text style={st.claimT}>Is this your business?</Text>
              <Text style={st.claimB}>Claim it free to update details, add photos and post specials.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.navy} />
          </Pressable>
        ) : null}

        {related.specials.length ? (
          <View style={st.sec}>
            <Text style={st.secT}>Current specials</Text>
            <View style={{ gap: 10 }}>
              {related.specials.map((x) => (
                <SpecialCard key={x.id} sp={x} />
              ))}
            </View>
          </View>
        ) : null}

        {b.about ? (
          <View style={st.sec}>
            <Text style={st.secT}>About</Text>
            <Text style={st.body}>{b.about}</Text>
          </View>
        ) : null}

        <View style={st.sec}>
          <Text style={st.secT}>Details</Text>
          <View style={st.card}>
            {fullAddress ? <Info icon="location" text={fullAddress} onPress={() => directions(`${b.name}, ${fullAddress}`, b.lat, b.lon)} /> : null}
            {b.phone ? <Info icon="call" text={b.phone} onPress={() => call(b.phone)} /> : null}
            {b.hours.length ? <Info icon="time" text={b.hours.join('\n')} /> : null}
            {b.payments.length ? <Info icon="card" text={b.payments.join(' · ')} /> : null}
            {links.map((l) => (
              <Info key={l.label} icon={l.icon} text={l.label} onPress={() => web(l.url)} link />
            ))}
          </View>
        </View>

        {related.events.length ? (
          <View style={st.sec}>
            <Text style={st.secT}>Upcoming events</Text>
            <View style={{ gap: 12 }}>
              {related.events.map((e) => (
                <EventCard key={e.id} e={e} />
              ))}
            </View>
          </View>
        ) : null}

        <Pressable style={st.webLink} onPress={() => web(b.webUrl + '#reviews')}>
          <Ionicons name="star" size={16} color={C.goldDark} />
          <Text style={st.webLinkT}>Read or write a review</Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

function Info({ icon, text, onPress, link }: { icon: IconName; text: string; onPress?: () => void; link?: boolean }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => [st.info, pressed && { backgroundColor: '#F1F5FA' }]}>
      <Ionicons name={icon} size={18} color={C.blue} style={{ marginTop: 1 }} />
      <Text style={[st.infoT, link && { color: C.blue, fontWeight: '700' }]}>{text}</Text>
      {onPress ? <Ionicons name="chevron-forward" size={15} color={C.muted} /> : null}
    </Pressable>
  );
}

const st = StyleSheet.create({
  hero: { height: 150, alignItems: 'center', justifyContent: 'flex-end' },
  logo: { width: 132, height: 132, borderRadius: 26, marginBottom: -50, borderWidth: 4, borderColor: C.white, ...shadow },
  head: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 20, gap: 4 },
  name: { fontSize: 26, fontWeight: '900', color: C.ink, textAlign: 'center' },
  meta: { fontSize: 14.5, color: C.muted, fontWeight: '700' },
  tag: { fontSize: 14.5, color: C.ink, fontStyle: 'italic', textAlign: 'center', marginTop: 4 },
  acts: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 18 },
  claim: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: 16, marginBottom: 0, padding: 14, borderRadius: R.md, backgroundColor: '#FFF4DA', borderWidth: 1, borderColor: C.gold },
  claimT: { fontWeight: '800', color: C.navy, fontSize: 15 },
  claimB: { color: C.ink, fontSize: 13, marginTop: 2 },
  sec: { paddingHorizontal: 16, marginTop: 24 },
  secT: { fontSize: 18, fontWeight: '900', color: C.ink, marginBottom: 10 },
  body: { fontSize: 15.5, lineHeight: 23, color: C.ink },
  card: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  info: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  infoT: { flex: 1, fontSize: 15, color: C.ink, lineHeight: 21 },
  webLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 24, padding: 12 },
  webLinkT: { color: C.goldDark, fontWeight: '800' },
});
