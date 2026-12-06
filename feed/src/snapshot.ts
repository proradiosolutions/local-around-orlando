import { BD, POST_TYPES, type BDConfig } from './bd';
import {
  AREAS,
  TIER_RANK,
  isPublicMember,
  isPublished,
  orlandoNow,
  toBusiness,
  toCategory,
  toEvent,
  toSpecial,
  toStory,
  type Raw,
} from './transform';
import type { Business, Category, Snapshot } from './types';

export interface RawSet {
  categories: Raw[];
  members: Raw[];
  events: Raw[];
  coupons: Raw[];
  blog: Raw[];
}

export async function fetchRaw(cfg: BDConfig): Promise<RawSet> {
  // Sequential on purpose: keeps us far below BD's 100 requests/minute limit.
  const categories = await BD.categories(cfg);
  const members = await BD.members(cfg);
  const events = await BD.posts(cfg, POST_TYPES.event);
  const coupons = await BD.posts(cfg, POST_TYPES.coupon);
  const blog = await BD.posts(cfg, POST_TYPES.blog);
  return { categories, members, events, coupons, blog };
}

export function buildSnapshot(raw: RawSet, site: string, now = new Date()): Snapshot {
  const today = orlandoNow(now).slice(0, 10);

  const categories: Category[] = raw.categories.map(toCategory).filter((c) => c.id && c.name);
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const businesses: Business[] = raw.members
    .filter(isPublicMember)
    .map((r) => toBusiness(r, site, catMap))
    .filter((b) => b.id && b.name && b.categoryName)
    .sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || a.name.localeCompare(b.name));
  const bizMap = new Map(businesses.map((b) => [b.id, b]));
  for (const b of businesses) {
    const c = catMap.get(b.categoryId);
    if (c) c.count++;
  }

  const events = raw.events
    .filter(isPublished)
    .map((r) => toEvent(r, site))
    .filter((e) => e.id && e.title && e.start)
    // keep anything still running today or later
    .filter((e) => (e.end || e.start).slice(0, 10) >= today)
    .sort((a, b) => a.start.localeCompare(b.start));

  const specials = raw.coupons
    .filter(isPublished)
    .map((r) => toSpecial(r, site, bizMap))
    .filter((s) => s.id && s.title)
    .filter((s) => !s.expires || s.expires.slice(0, 10) >= today)
    .sort((a, b) => b.published.localeCompare(a.published));

  const stories = raw.blog
    .filter(isPublished)
    .map((r) => toStory(r, site))
    .filter((s) => s.id && s.title && !/^sample\b/i.test(s.title)) // skip BD's built-in sample posts
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 30);

  return {
    generatedAt: now.toISOString(),
    site,
    areas: AREAS,
    categories: categories.filter((c) => c.count > 0 || c.slug !== 'local-business'),
    businesses,
    events,
    specials,
    stories,
  };
}

/** Items that appeared since the previous snapshot (used for push alerts). */
export function diff(prev: Snapshot | null, next: Snapshot) {
  if (!prev) return { events: [], specials: [] };
  const oldE = new Set(prev.events.map((e) => e.id));
  const oldS = new Set(prev.specials.map((s) => s.id));
  return {
    events: next.events.filter((e) => !oldE.has(e.id)),
    specials: next.specials.filter((s) => !oldS.has(s.id)),
  };
}
