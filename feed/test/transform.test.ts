// Runs the worker end-to-end against mocked Brilliant Directories + Expo APIs.
//   npx tsx test/transform.test.ts
import assert from 'node:assert/strict';
import worker, { refresh, weekendEvents } from '../src/index';
import { buildSnapshot } from '../src/snapshot';
import { bdDate, cityFrom, decodeUrl, htmlToText, orlandoNow, tierFor } from '../src/transform';
import type { Env, KV } from '../src/env';

const SITE = 'https://www.localaroundorlando.com';

// ---- fixtures shaped like real BD rows (incl. private fields that must never leak)
const member = (o: Record<string, unknown>) => ({
  user_id: '74', first_name: 'Owner', last_name: 'Name', email: 'owner@private.example', password: '$2y$10$hash',
  token: 'claimtoken123', cookie: 'sess', card_info: { last4: '4242' }, credit_balance: '$20.00',
  company: 'Broadway Pizza Bar', phone_number: '407-555-0100', address1: '403 Broadway', address2: '',
  city: 'Kissimmee', zip_code: '34741', state_code: 'FL', state_ln: 'Florida', active: '2', subscription_id: '7',
  profession_id: '4', website: 'https%3A%2F%2Fbroadwaypizzabar.com', facebook: 'http%3A%2F%2Fwww.facebook.com',
  instagram: 'https%3A%2F%2Fwww.instagram.com%2Fbroadwaypizzabar', about_me: '<p>Pizza &amp; drafts in <b>downtown</b>.</p>',
  rep_matters: 'Mon - Fri 11am - 10pm\rSat 11am - 11pm', affiliation: 'Cash\rVisa', quote: 'Best slice in town',
  filename: 'kissimmee/restaurants-dining/broadway-pizza-bar', image_main_file: '/pictures/profile/pimage-74-x.webp',
  lat: '28.29', lon: '-81.40', modtime: '2026-12-05T20:35:19+00:00', ...o,
});
const RAW = {
  categories: [
    { profession_id: '3', name: 'Local Business', filename: 'local-business' },
    { profession_id: '4', name: 'Restaurants & Dining', filename: 'restaurants-dining' },
    { profession_id: '9', name: 'Home Services', filename: 'home-services-1' },
  ],
  members: [
    member({}),
    member({ user_id: '55', company: 'FHS Air Conditioning', subscription_id: '3', profession_id: '9', city: 'Davenport' }),
    member({ user_id: '60', company: 'Featured Cafe', subscription_id: '2', city: 'Sanford' }),
    member({ user_id: '1', company: 'Sample Member Inc.', state_code: 'CA', state_ln: 'California', city: 'Los Angeles' }),
    member({ user_id: '99', company: 'Inactive Biz', active: '3' }),
  ],
  events: [
    { post_id: '51', post_title: 'Clermont Christmas Parade 2026', post_status: '1', post_start_date: '20261205100000', post_expire_date: '20261205120000',
      post_location: 'Waterfront Park, 100 3rd Street, Clermont, FL 34711', post_venue: 'Historic Downtown Clermont',
      post_content: '<p>Free parade.</p><p><strong>Cost:</strong> Free</p>', post_tags: 'Clermont, parade, free', start_time: '10:00 AM', end_time: '12:00 PM',
      post_url: 'https://www.clermontfl.gov/x', post_filename: 'events/clermont-christmas-parade-2026', post_image: '/uploads/news-pictures/pphoto-51.webp',
      post_author: 'Local Around Orlando', user_id: '5', post_live_date: '2026-12-05T07:48:44-05:00', post_token: 'secret' },
    { post_id: '70', post_title: 'Now Snowing Nightly in Celebration 2026', post_status: '1', post_start_date: '20261128180000', post_expire_date: '20261231210000',
      post_location: 'Celebration Town Center, 701 Front Street, Celebration, FL 34747', post_venue: 'Celebration Town Center', post_content: '<p>Snow!</p>',
      post_tags: '', start_time: '6:00 PM', end_time: '9:00 PM', post_filename: 'events/now-snowing', post_image: '/uploads/news-pictures/pphoto-70.webp',
      post_author: 'Local Around Orlando', user_id: '5', post_live_date: '2026-11-20T07:48:44-05:00' },
    { post_id: '40', post_title: 'Old event', post_status: '1', post_start_date: '20261101100000', post_expire_date: '20261101120000', post_live_date: '2026-10-01T00:00:00Z' },
    { post_id: '41', post_title: 'Draft event', post_status: '0', post_start_date: '20261210100000', post_expire_date: '' },
  ],
  coupons: [
    { post_id: '76', post_title: 'Happy Hour: 2-for-1 Drafts', post_status: '1', user_id: '74', post_venue: 'Broadway Pizza Bar',
      post_location: '403 Broadway, Kissimmee, FL 34741', post_start_date: '20261205000000', post_expire_date: '20270228235900',
      post_content: '<p>Daily 3&ndash;6 PM.</p>', post_filename: 'coupons/happy-hour', post_image: '', post_live_date: '2026-12-05T12:49:59-05:00' },
  ],
  blog: [{ post_id: '8', post_title: 'Sample Blog Article 3', post_status: '1', post_content: '<p>BD demo</p>', post_filename: 'blog/sample-3', post_live_date: '2026-12-02T00:00:00Z' },
    { post_id: '9', post_title: 'Holiday guide', post_status: '1', post_content: '<p>' + 'word '.repeat(80) + '</p>', post_filename: 'blog/sample', post_live_date: '2026-12-01T00:00:00Z' }],
};

// ---- unit checks
assert.equal(tierFor('3'), 'partner');
assert.equal(tierFor('2'), 'featured');
assert.equal(tierFor('7'), 'unclaimed');
assert.equal(tierFor('1'), 'basic');
assert.equal(bdDate('20261205100000'), '2026-12-05T10:00:00');
assert.equal(bdDate('00000000000000'), '');
assert.equal(decodeUrl('http%3A%2F%2Fwww.facebook.com'), '', 'placeholder social links dropped');
assert.equal(decodeUrl('https%3A%2F%2Fbroadwaypizzabar.com'), 'https://broadwaypizzabar.com');
assert.equal(decodeUrl('javascript:alert(1)'), '');
assert.equal(htmlToText('<p>A &amp; B</p><p>C&rsquo;s</p>'), 'A & B\nC’s');
assert.equal(cityFrom('123 Main St, Lake Mary, FL 32746'), 'Lake Mary');
assert.equal(cityFrom('Water St, Celebration, FL'), 'Celebration');
assert.match(orlandoNow(new Date('2026-12-06T14:30:00Z')), /^2026-12-06T09:30:00$/);

// ---- snapshot build
const now = new Date('2026-12-05T15:00:00Z'); // Sat 10 AM in Orlando
const snap = buildSnapshot(RAW, SITE, now);
assert.deepEqual(snap.businesses.map((b) => b.id), ['55', '60', '74'], 'FL + active only, partner > featured > unclaimed');
const bpb = snap.businesses.find((b) => b.id === '74')!;
assert.equal(bpb.tier, 'unclaimed');
assert.equal(bpb.claimUrl, SITE + '/join?claim=claimtoken123');
assert.equal(bpb.image, SITE + '/pictures/profile/pimage-74-x.webp');
assert.equal(bpb.webUrl, SITE + '/kissimmee/restaurants-dining/broadway-pizza-bar');
assert.equal(bpb.about, 'Pizza & drafts in downtown.');
assert.deepEqual(bpb.hours, ['Mon - Fri 11am - 10pm', 'Sat 11am - 11pm']);
assert.deepEqual(bpb.social, { instagram: 'https://www.instagram.com/broadwaypizzabar' });
assert.equal(snap.businesses.find((b) => b.id === '55')!.claimUrl, '', 'claim link only for unclaimed');
// real BD shape: placeholder main image, logo in photos_schema, no claim token
const real = buildSnapshot({ ...RAW, members: [member({ token: undefined, image_main_file: 'https://localaroundorlando.com/images/Elegant-teal-storefront-avatar.png',
  photos_schema: [{ file: 'pimage-58-x.webp', type: 'photo' }, { file: 'limage-31-x.webp', type: 'logo' }] }),
  member({ user_id: '77', token: undefined, profile_photo: null, image_main_file: 'https://localaroundorlando.com/images/Elegant-teal-storefront-avatar.png', photos_schema: [{ file: 'pimage-9-y.webp', type: 'photo' }] }),
  member({ user_id: '78', token: undefined, image_main_file: 'https://localaroundorlando.com/images/Elegant-teal-storefront-avatar.png' }),
  member({ user_id: '5', company: 'Local Around Orlando', profession_id: '' })] }, SITE, now);
assert.equal(real.businesses.find((b) => b.id === '74')!.image, SITE + '/logos/profile/limage-31-x.webp', 'logo preferred');
assert.equal(real.businesses.find((b) => b.id === '77')!.image, SITE + '/pictures/profile/pimage-9-y.webp', 'photo fallback');
assert.equal(real.businesses.find((b) => b.id === '78')!.image, '', 'placeholder dropped');
assert.equal(real.businesses.find((b) => b.id === '74')!.claimUrl, SITE + '/kissimmee/restaurants-dining/broadway-pizza-bar', 'claim via profile page');
assert.ok(!real.businesses.some((b) => b.id === '5'), 'site staff account without a category is hidden');
assert.deepEqual(snap.events.map((e) => e.id), ['70', '51'], 'past + draft events dropped, sorted by start');
const parade = snap.events.find((e) => e.id === '51')!;
assert.equal(parade.city, 'Clermont');
assert.equal(parade.free, true);
assert.equal(parade.image, SITE + '/uploads/news-pictures/pphoto-51.webp');
assert.equal(parade.businessId, '');
assert.equal(snap.specials[0].businessName, 'Broadway Pizza Bar');
assert.equal(snap.specials[0].image, bpb.image, 'special falls back to business image');
assert.equal(snap.specials[0].description, 'Daily 3–6 PM.');
assert.ok(snap.stories[0].excerpt.endsWith('…'));
assert.deepEqual(snap.stories.map((x) => x.id), ['9'], 'BD sample blog posts are skipped');
assert.equal(snap.categories.find((c) => c.id === '4')!.count, 2);

// privacy: none of the private values may appear anywhere in the output
const out = JSON.stringify(snap);
for (const secret of ['owner@private.example', '$2y$10$hash', 'sess', '4242', '$20.00', 'post_token', 'secret', 'Owner', 'Los Angeles'])
  assert.ok(!out.includes(secret), 'leaked: ' + secret);

assert.deepEqual(weekendEvents(snap, now).map((e) => e.id).sort(), ['51', '70']);

// ---- worker end-to-end with fake KV + mocked fetch
class MemKV implements KV {
  m = new Map<string, string>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async put(k: string, v: string) { this.m.set(k, v); }
  async delete(k: string) { this.m.delete(k); }
  async list(o?: { prefix?: string }) {
    return { keys: [...this.m.keys()].filter((k) => !o?.prefix || k.startsWith(o.prefix)).map((name) => ({ name })), list_complete: true };
  }
}
const kv = new MemKV();
const env: Env = { LAO: kv, BD_SITE: SITE, BD_API_KEY: 'test-key', ADMIN_TOKEN: 'admin-secret' };
const pushed: unknown[] = [];
const bdCalls: string[] = [];
let extraEvent = false;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const u = new URL(String(input));
  if (u.hostname === 'exp.host') {
    const body = JSON.parse(String(init?.body));
    pushed.push(...body);
    return new Response(JSON.stringify({ data: body.map(() => ({ status: 'ok' })) }));
  }
  assert.equal((init?.headers as Record<string, string>)['X-Api-Key'], 'test-key');
  bdCalls.push(u.pathname + u.search);
  const page = u.searchParams.get('page');
  let rows: unknown[] = [];
  if (u.pathname.endsWith('/list_professions/get')) rows = RAW.categories;
  else if (u.pathname.endsWith('/user/get')) rows = page ? RAW.members.slice(3) : RAW.members.slice(0, 3); // 2 pages
  else if (u.searchParams.get('property_value') === '8') {
    const fresh = { ...RAW.events[0], post_id: '88', post_title: 'Sanford Food Truck Night', post_location: 'Magnolia Square, Sanford, FL',
      post_start_date: '20261218170000', post_expire_date: '20261218210000', post_live_date: new Date().toISOString() };
    rows = extraEvent ? [...RAW.events, fresh] : RAW.events;
  } else if (u.searchParams.get('property_value') === '7') rows = RAW.coupons;
  else rows = RAW.blog;
  return new Response(JSON.stringify({ status: 'success', message: rows, next_page: u.pathname.endsWith('/user/get') && !page ? 'MipfKjI=' : null }));
}) as typeof fetch;

const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  worker.fetch(new Request('https://feed.test' + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env);

(async () => {
  assert.equal((await call('GET', '/v1/snapshot')).status, 503, 'no data yet');
  assert.equal((await call('POST', '/v1/admin/refresh')).status, 401, 'admin needs token');
  const r = await call('POST', '/v1/admin/refresh', undefined, { Authorization: 'Bearer admin-secret' });
  const rj = (await r.json()) as { ok: boolean; businesses: number };
  assert.ok(rj.ok);
  assert.equal(rj.businesses, 3, 'followed BD cursor to page 2');
  assert.ok(bdCalls.some((c) => c.includes('page=MipfKjI')));

  const s1 = await call('GET', '/v1/snapshot');
  assert.equal(s1.status, 200);
  const etag = s1.headers.get('ETag')!;
  assert.equal((await call('GET', '/v1/snapshot', undefined, { 'If-None-Match': etag })).status, 304);

  assert.equal((await call('POST', '/v1/push/register', { token: 'nope' })).status, 400);
  const tok = 'ExponentPushToken[abcdefghijklmnop]';
  assert.equal((await call('POST', '/v1/push/register', { token: tok, areas: ['Sanford', 'Atlantis'], topics: ['events', 'bogus'], platform: 'ios' })).status, 200);
  const stored = JSON.parse((await kv.get('tok:' + tok))!);
  assert.deepEqual(stored.areas, ['Sanford']);
  assert.deepEqual(stored.topics, ['events']);
  const tok2 = 'ExponentPushToken[qrstuvwxyz123456]';
  await call('POST', '/v1/push/register', { token: tok2, areas: ['Clermont'], topics: ['events', 'specials'] });

  // first scheduled run just records what exists
  await refresh(env, { notify: true });
  assert.equal(pushed.length, 0, 'no blast on first run');
  // a new Sanford event appears → only the Sanford subscriber hears about it (unless quiet hours)
  extraEvent = true;
  const res = await refresh(env, { notify: true });
  const hour = Number(orlandoNow().slice(11, 13));
  if (hour >= 8 && hour < 21) {
    assert.equal(res.pushed, 1);
    const p = pushed[0] as { to: string; title: string; data: { type: string; id: string } };
    assert.equal(p.to, tok);
    assert.equal(p.title, 'New event: Sanford Food Truck Night');
    assert.deepEqual(p.data, { type: 'event', id: '88' });
  } else {
    assert.equal(res.pushed, 0, 'quiet hours hold alerts');
  }

  // admin broadcast filtered by area
  const n = await call('POST', '/v1/admin/notify', { title: 'Hi', body: 'Clermont news', area: 'Clermont' }, { Authorization: 'Bearer admin-secret' });
  assert.equal(((await n.json()) as { subscribers: number }).subscribers, 1);

  assert.equal((await call('POST', '/v1/push/unregister', { token: tok })).status, 200);
  assert.equal(await kv.get('tok:' + tok), null);
  assert.equal((await call('GET', '/v1/nothing')).status, 404);
  console.log('All feed tests passed');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
