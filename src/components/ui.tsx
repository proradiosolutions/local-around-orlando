import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { whenLabel } from '../dates';
import { C, R, catStyle, shadow } from '../theme';
import type { Business, Category, Event, Special, Tier } from '../types';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Photo with a branded fallback (category colour + icon or initials). */
export function Img({
  uri,
  style,
  icon = 'storefront',
  color = C.blue,
  label,
  contain,
  backdrop,
}: {
  uri?: string;
  style: StyleProp<ViewStyle>;
  icon?: string;
  color?: string;
  label?: string;
  contain?: boolean;
  /** Show the whole image (no cropping) over a blurred copy of itself */
  backdrop?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (uri && !failed && backdrop) {
    return (
      <View style={[style, { overflow: 'hidden', backgroundColor: '#1B2A4A' }]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={28} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,26,74,0.25)' }]} />
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          transition={200}
          onError={() => setFailed(true)}
        />
      </View>
    );
  }
  if (uri && !failed) {
    return (
      <View style={[style, { overflow: 'hidden', backgroundColor: contain ? C.white : '#E9EEF5' }]}>
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit={contain ? 'contain' : 'cover'}
          transition={200}
          onError={() => setFailed(true)}
        />
      </View>
    );
  }
  const initials = (label || '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .split(/\s+/)
    .filter((w) => w && !/^(the|and|of|a)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <View style={[style, { backgroundColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }]}>
      {initials ? (
        <Text style={{ color: C.white, fontWeight: '800', fontSize: 22, letterSpacing: 0.5 }}>{initials}</Text>
      ) : (
        <Ionicons name={icon as IconName} size={30} color="rgba(255,255,255,0.95)" />
      )}
    </View>
  );
}

export function TierBadge({ tier, small }: { tier: Tier; small?: boolean }) {
  if (tier === 'basic' || tier === 'unclaimed') return null;
  const partner = tier === 'partner';
  return (
    <View style={[s.badge, partner ? { backgroundColor: C.navy } : { backgroundColor: C.gold }, small && { paddingVertical: 2, paddingHorizontal: 7 }]}>
      <Ionicons name={partner ? 'diamond' : 'star'} size={small ? 10 : 12} color={partner ? C.gold : C.ink} />
      <Text style={[s.badgeT, { color: partner ? C.gold : C.ink }, small && { fontSize: 10 }]}>{partner ? 'CATEGORY PARTNER' : 'FEATURED'}</Text>
    </View>
  );
}

export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: !!on }}>
      {icon ? <Ionicons name={icon} size={14} color={on ? C.white : C.blue} style={{ marginRight: 5 }} /> : null}
      <Text style={[s.chipT, on && { color: C.white }]}>{label}</Text>
    </Pressable>
  );
}

export function AreaChips({ areas, value, onChange }: { areas: string[]; value: string; onChange: (a: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      <Chip label="All areas" icon="location" on={value === 'all'} onPress={() => onChange('all')} />
      {areas.map((a) => (
        <Chip key={a} label={a} on={value === a} onPress={() => onChange(a)} />
      ))}
    </ScrollView>
  );
}

export function SectionHeader({ title, action, onAction, icon }: { title: string; action?: string; onAction?: () => void; icon?: IconName }) {
  return (
    <View style={s.sh}>
      {icon ? (
        <View style={s.shIcon}>
          <Ionicons name={icon} size={16} color={C.ink} />
        </View>
      ) : null}
      <Text style={s.shT}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={s.shA}>
            {action} <Ionicons name="chevron-forward" size={12} />
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function BusinessRow({ b, cat }: { b: Business; cat?: Category }) {
  const st = catStyle(cat?.slug);
  return (
    <Pressable onPress={() => router.push(`/business/${b.id}`)} style={({ pressed }) => [s.row, b.tier === 'partner' && s.rowPartner, b.tier === 'featured' && s.rowFeatured, pressed && { opacity: 0.85 }]}>
      <Img uri={b.image} style={s.rowImg} icon={st.icon} color={st.color} label={b.name} contain />
      <View style={{ flex: 1, minWidth: 0 }}>
        <TierBadge tier={b.tier} small />
        <Text style={s.rowName} numberOfLines={1}>
          {b.name}
        </Text>
        <Text style={s.rowMeta} numberOfLines={1}>
          {[b.categoryName, b.city].filter(Boolean).join(' · ')}
        </Text>
        {b.tagline ? (
          <Text style={s.rowTag} numberOfLines={1}>
            {b.tagline}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </Pressable>
  );
}

export function EventCard({ e, wide }: { e: Event; wide?: boolean }) {
  return (
    <Pressable onPress={() => router.push(`/event/${e.id}`)} style={({ pressed }) => [s.ev, wide ? { width: 260 } : null, pressed && { opacity: 0.88 }]}>
      <Img uri={e.image} style={s.evImg} icon="calendar" color={C.blue} />
      {e.free ? (
        <View style={s.free}>
          <Text style={s.freeT}>FREE</Text>
        </View>
      ) : null}
      <View style={{ padding: 12, gap: 3 }}>
        <Text style={s.evWhen} numberOfLines={1}>
          {whenLabel(e.start, e.end, e.startTime)}
        </Text>
        <Text style={s.evT} numberOfLines={2}>
          {e.title}
        </Text>
        <Text style={s.rowMeta} numberOfLines={1}>
          <Ionicons name="location" size={12} color={C.coral} /> {[e.venue, e.city].filter(Boolean).join(', ')}
        </Text>
      </View>
    </Pressable>
  );
}

export function SpecialCard({ sp, wide }: { sp: Special; wide?: boolean }) {
  return (
    <Pressable onPress={() => router.push(`/special/${sp.id}`)} style={({ pressed }) => [s.sp, wide ? { width: 270 } : null, pressed && { opacity: 0.88 }]}>
      <Img uri={sp.image} style={s.spImg} icon="pricetag" color={C.coral} label={sp.businessName} contain />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={s.spBiz} numberOfLines={1}>
          {sp.businessName}
        </Text>
        <Text style={s.evT} numberOfLines={2}>
          {sp.title}
        </Text>
        {sp.city ? (
          <Text style={s.rowMeta} numberOfLines={1}>
            {sp.city}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export function Empty({ icon = 'sparkles', title, body, action, onAction }: { icon?: IconName; title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={30} color={C.blue} />
      <Text style={s.emptyT}>{title}</Text>
      {body ? <Text style={s.emptyB}>{body}</Text> : null}
      {action ? (
        <Pressable onPress={onAction} style={s.btnPrimary}>
          <Text style={s.btnPrimaryT}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ActionButton({ icon, label, onPress, primary, style }: { icon: IconName; label: string; onPress: () => void; primary?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.act, primary && s.actP, pressed && { opacity: 0.8 }, style]} accessibilityRole="button">
      <Ionicons name={icon} size={18} color={primary ? C.white : C.blue} />
      <Text style={[s.actT, primary && { color: C.white }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Banner({ text, tone = 'info' }: { text: string; tone?: 'info' | 'warn' }) {
  return (
    <View style={[s.banner, tone === 'warn' && { backgroundColor: '#FFF4DA', borderColor: '#F3D98A' }]}>
      <Ionicons name={tone === 'warn' ? 'cloud-offline' : 'information-circle'} size={16} color={tone === 'warn' ? C.goldDark : C.blue} />
      <Text style={s.bannerT}>{text}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: R.pill, paddingVertical: 3, paddingHorizontal: 9, marginBottom: 3 },
  badgeT: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  chip: { flexDirection: 'row', alignItems: 'center', height: 36, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: C.white, borderWidth: 1.5, borderColor: '#DFE7F1' },
  chipOn: { backgroundColor: C.blue, borderColor: C.blue },
  chipT: { fontWeight: '700', color: C.ink, fontSize: 14 },
  sh: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginTop: 26, marginBottom: 12 },
  shIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  shT: { flex: 1, fontSize: 20, fontWeight: '800', color: C.ink },
  shA: { color: C.blue, fontWeight: '700', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: C.card, borderRadius: R.md, marginHorizontal: 16, marginBottom: 10, borderWidth: 1, borderColor: C.line },
  rowPartner: { borderColor: C.gold, borderWidth: 2 },
  rowFeatured: { borderColor: C.blue, borderWidth: 2 },
  rowImg: { width: 64, height: 64, borderRadius: 12, borderWidth: 1, borderColor: C.line },
  rowName: { fontSize: 16, fontWeight: '800', color: C.ink },
  rowMeta: { fontSize: 13, color: C.muted, fontWeight: '600' },
  rowTag: { fontSize: 13, color: C.ink, marginTop: 1 },
  ev: { backgroundColor: C.card, borderRadius: R.md, overflow: 'hidden', ...shadow },
  evImg: { width: '100%', height: 130 },
  evWhen: { fontSize: 12.5, fontWeight: '800', color: C.blue },
  evT: { fontSize: 15.5, fontWeight: '800', color: C.ink, lineHeight: 20 },
  free: { position: 'absolute', top: 10, right: 10, backgroundColor: C.teal, borderRadius: R.pill, paddingHorizontal: 9, paddingVertical: 3 },
  freeT: { fontSize: 11, fontWeight: '900', color: C.navy },
  sp: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.card, borderRadius: R.md, padding: 12, ...shadow },
  spImg: { width: 72, height: 72, borderRadius: 12, borderWidth: 1, borderColor: C.line },
  spBiz: { fontSize: 12.5, fontWeight: '800', color: C.coral, textTransform: 'uppercase', letterSpacing: 0.3 },
  empty: { alignItems: 'center', padding: 28, gap: 8, marginHorizontal: 16, backgroundColor: C.card, borderRadius: R.lg },
  emptyT: { fontSize: 17, fontWeight: '800', color: C.ink, textAlign: 'center' },
  emptyB: { fontSize: 14.5, color: C.muted, textAlign: 'center', lineHeight: 20 },
  btnPrimary: { marginTop: 8, backgroundColor: C.blue, borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 10 },
  btnPrimaryT: { color: C.white, fontWeight: '800' },
  act: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', height: 46, borderRadius: 14, backgroundColor: '#EAF2FD' },
  actP: { backgroundColor: C.blue },
  actT: { color: C.blue, fontWeight: '800', fontSize: 14.5 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: '#EAF2FD', borderWidth: 1, borderColor: '#CFE0F7' },
  bannerT: { flex: 1, fontSize: 13, color: C.ink },
});
