// Turns raw Brilliant Directories API records into the public app shapes.
// SECURITY: this is a strict allow-list. Raw BD member rows contain emails,
// password hashes, session tokens and billing info — only the fields named
// below ever leave the worker.

import type { Business, Category, Event, Special, Story, Tier } from './types';

export type Raw = Record<string, unknown>;

export const AREAS = ['Orlando', 'Kissimmee', 'Celebration', 'Sanford', 'Winter Garden', 'Clermont', 'Davenport'];

// Membership plan ids on localaroundorlando.com
// 1 Basic, 2 Featured, 3 Category Partner, 6 Featured (legacy), 7 Unclaimed Listing
export function tierFor(subscriptionId: string): Tier {
  switch (subscriptionId) {
    case '3':
      return 'partner';
    case '2':
    case '6':
      return 'featured';
    case '7':
      return 'unclaimed';
    default:
      return 'basic';
  }
}

export const TIER_RANK: Record<Tier, number> = { partner: 0, featured: 1, basic: 2, unclaimed: 3 };

export function str(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

export function decodeUrl(v: unknown): string {
  let s = str(v);
  if (!s) return '';
  try {
    if (/%[0-9a-f]{2}/i.test(s)) s = decodeURIComponent(s);
  } catch {
    /* keep as-is */
  }
  if (!/^https?:\/\//i.test(s)) return '';
  // BD seeds placeholder links on sample data ("http://www.facebook.com"): drop bare domains.
  try {
    const u = new URL(s);
    if (u.pathname === '/' && !u.search && /(facebook|instagram|twitter|tiktok|youtube|linkedin|pinterest)\.com$/i.test(u.hostname))
      return '';
  } catch {
    return '';
  }
  return s;
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&rdquo;': '”',
  '&ldquo;': '“',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&middot;': '·',
};

export function htmlToText(html: unknown): string {
  let s = str(html);
  if (!s) return '';
  s = s
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&[a-z]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? e)
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

export function lines(v: unknown): string[] {
  return str(v)
    .split(/\r\n|\r|\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function absUrl(site: string, v: unknown): string {
  const s = str(v);
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('//')) return 'https:' + s;
  return site.replace(/\/$/, '') + '/' + s.replace(/^\//, '');
}

/** BD stores post dates as "YYYYMMDDHHmmss" in site local time. */
export function bdDate(v: unknown): string {
  const s = str(v);
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?$/.exec(s);
  if (!m || m[1] === '0000') return '';
  return `${m[1]}-${m[2]}-${m[3]}T${m[4] ?? '00'}:${m[5] ?? '00'}:${m[6] ?? '00'}`;
}

export function isoDate(v: unknown): string {
  const s = str(v);
  if (!s) return '';
  const d = new Date(s);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

export function cityFrom(...parts: unknown[]): string {
  const hay = parts.map(str).join(' , ').toLowerCase();
  for (const a of AREAS) if (hay.includes(a.toLowerCase())) return a;
  // "..., Lake Mary, FL 32746" → "Lake Mary"
  const m = /,\s*([A-Za-z .'-]+),\s*(?:FL|Florida)\b/.exec(parts.map(str).join(', '));
  return m ? m[1].trim() : '';
}

function num(v: unknown): number | null {
  const n = parseFloat(str(v));
  return isFinite(n) && n !== 0 ? n : null;
}

export function toCategory(r: Raw): Category {
  return { id: str(r.profession_id), name: str(r.name), slug: str(r.filename), count: 0 };
}

export function isPublicMember(r: Raw): boolean {
  if (str(r.active) !== '2') return false; // 2 = active in BD
  const st = str(r.state_code).toUpperCase();
  const stl = str(r.state_ln).toLowerCase();
  return st === 'FL' || stl === 'florida';
}

const PLACEHOLDER = /profile-holder|storefront-avatar|default[-_.]|no-image|placeholder/i;

/** Prefer the uploaded logo, then a profile photo, then whatever BD calls the main image. */
export function bestImage(r: Raw, site: string): string {
  const photos = Array.isArray(r.photos_schema) ? (r.photos_schema as Raw[]) : [];
  const logo = photos.find((p) => str(p.type) === 'logo' && str(p.file));
  if (logo) return absUrl(site, '/logos/profile/' + str(logo.file));
  const pp = str(r.profile_photo);
  if (pp && !PLACEHOLDER.test(pp)) return absUrl(site, pp);
  const photo = photos.find((p) => str(p.type) !== 'logo' && str(p.file));
  if (photo) return absUrl(site, '/pictures/profile/' + str(photo.file));
  const main = str(r.image_main_file);
  if (main && !PLACEHOLDER.test(main)) return absUrl(site, main);
  return '';
}

export function toBusiness(r: Raw, site: string, cats: Map<string, Category>): Business {
  const tier = tierFor(str(r.subscription_id));
  const cat = cats.get(str(r.profession_id));
  const name = str(r.company) || [str(r.first_name), str(r.last_name)].filter(Boolean).join(' ');
  const image = bestImage(r, site);
  const social: Business['social'] = {};
  const fb = decodeUrl(r.facebook);
  if (fb) social.facebook = fb;
  const ig = decodeUrl(r.instagram);
  if (ig) social.instagram = ig;
  const tt = decodeUrl(r.tiktok);
  if (tt) social.tiktok = tt;
  const yt = decodeUrl(r.youtube);
  if (yt) social.youtube = yt;
  const token = str(r.token) || str(r.userid);
  return {
    id: str(r.user_id),
    name,
    categoryId: str(r.profession_id),
    categoryName: cat?.name ?? '',
    tier,
    city: str(r.city),
    address: [str(r.address1), str(r.address2)].filter(Boolean).join(', '),
    zip: str(r.zip_code),
    phone: str(r.phone_number),
    website: decodeUrl(r.website),
    bookingLink: decodeUrl(r.booking_link),
    lat: num(r.lat),
    lon: num(r.lon),
    image,
    about: htmlToText(r.about_me),
    tagline: str(r.quote),
    hours: lines(r.rep_matters),
    payments: lines(r.affiliation),
    social,
    webUrl: absUrl(site, r.filename),
    // The API doesn't expose the claim token; the profile page carries the site's claim button.
    claimUrl: tier !== 'unclaimed' ? '' : token ? `${site.replace(/\/$/, '')}/join?claim=${encodeURIComponent(token)}` : absUrl(site, r.filename),
    updated: isoDate(r.modtime),
  };
}

export function toEvent(r: Raw, site: string): Event {
  const desc = htmlToText(r.post_content) || str(r.post_caption);
  const tags = str(r.post_tags)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  return {
    id: str(r.post_id),
    title: str(r.post_title),
    start: bdDate(r.post_start_date),
    end: bdDate(r.post_expire_date),
    startTime: str(r.start_time) === 'N/A' ? '' : str(r.start_time),
    endTime: str(r.end_time) === 'N/A' ? '' : str(r.end_time),
    venue: str(r.post_venue),
    location: str(r.post_location),
    city: cityFrom(r.post_location, r.post_venue, r.post_title),
    image: absUrl(site, r.post_image),
    description: desc,
    tags,
    free: tags.some((t) => /^free$/i.test(t)) || /\bcost:\s*free\b/i.test(desc),
    organizerUrl: decodeUrl(r.post_url),
    webUrl: absUrl(site, r.post_filename),
    businessId: str(r.post_author) === 'Local Around Orlando' ? '' : str(r.user_id),
    published: isoDate(r.post_live_date) || isoDate(r.revision_timestamp),
  };
}

export function toSpecial(r: Raw, site: string, members: Map<string, Business>): Special {
  const biz = members.get(str(r.user_id));
  return {
    id: str(r.post_id),
    title: str(r.post_title),
    businessId: biz ? biz.id : '',
    businessName: biz?.name || str(r.post_venue) || str(r.post_author),
    venue: str(r.post_venue),
    location: str(r.post_location),
    city: biz?.city || cityFrom(r.post_location, r.post_venue),
    starts: bdDate(r.post_start_date),
    expires: bdDate(r.post_expire_date),
    image: absUrl(site, r.post_image) || biz?.image || '',
    description: htmlToText(r.post_content) || str(r.post_caption),
    webUrl: absUrl(site, r.post_filename),
    published: isoDate(r.post_live_date) || isoDate(r.revision_timestamp),
  };
}

export function toStory(r: Raw, site: string): Story {
  const text = htmlToText(r.post_content) || str(r.post_caption);
  return {
    id: str(r.post_id),
    title: str(r.post_title),
    image: absUrl(site, r.post_image),
    excerpt: text.length > 220 ? text.slice(0, 217).replace(/\s+\S*$/, '') + '…' : text,
    published: isoDate(r.post_live_date) || isoDate(r.revision_timestamp),
    webUrl: absUrl(site, r.post_filename),
  };
}

/** "Now" in Orlando as a naive local timestamp, comparable with bdDate() strings. */
export function orlandoNow(d = new Date()): string {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '00';
  const h = g('hour') === '24' ? '00' : g('hour');
  return `${g('year')}-${g('month')}-${g('day')}T${h}:${g('minute')}:${g('second')}`;
}

export function isPublished(r: Raw): boolean {
  return str(r.post_status) === '1';
}
