// Local Around Orlando data feed (Cloudflare Worker)
//
//   GET  /v1/snapshot            public directory data for the app (cached, ETag)
//   GET  /v1/health              last refresh info
//   POST /v1/push/register       { token, areas[], topics[], platform }
//   POST /v1/push/unregister     { token }
//   POST /v1/admin/refresh       Authorization: Bearer ADMIN_TOKEN  → rebuild now
//   POST /v1/admin/notify        Authorization: Bearer ADMIN_TOKEN  { title, body, area? }
//
// Cron: every 15 min rebuilds the snapshot from Brilliant Directories and pushes
// alerts for newly published events/specials; Fridays sends weekend picks.

import type { Ctx, Env, ScheduledEvent } from './env';
import { buildSnapshot, fetchRaw } from './snapshot';
import { listSubscribers, plural, sanitizeSubscriber, send, validToken, wants, type PushMessage, type Subscriber, type Topic } from './push';
import { AREAS, orlandoNow } from './transform';
import type { Event, Snapshot, Special } from './types';

const SNAP_KEY = 'snapshot';
const NOTIFIED_KEY = 'notified';
const WEEKEND_CRON = '0 14 * * 5'; // Fridays 9 AM EST / 10 AM EDT

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, If-None-Match',
};

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra },
  });
}

function isAdmin(req: Request, env: Env) {
  const h = req.headers.get('Authorization') || '';
  return !!env.ADMIN_TOKEN && h === `Bearer ${env.ADMIN_TOKEN}`;
}

async function readSnapshot(env: Env): Promise<Snapshot | null> {
  const s = await env.LAO.get(SNAP_KEY);
  return s ? (JSON.parse(s) as Snapshot) : null;
}

export async function refresh(env: Env, opts: { notify: boolean }) {
  const site = (env.BD_SITE || 'https://www.localaroundorlando.com').replace(/\/$/, '');
  const raw = await fetchRaw({ site, apiKey: env.BD_API_KEY });
  const snap = buildSnapshot(raw, site);
  // Guard against wiping the app with an empty pull (BD outage, bad key, …)
  const prev = await readSnapshot(env);
  if (prev && prev.businesses.length > 20 && snap.businesses.length < prev.businesses.length * 0.5) {
    throw new Error(`Refusing to publish: business count dropped from ${prev.businesses.length} to ${snap.businesses.length}`);
  }
  await env.LAO.put(SNAP_KEY, JSON.stringify(snap));
  let pushed = 0;
  if (opts.notify) pushed = await notifyNew(env, snap);
  return { generatedAt: snap.generatedAt, businesses: snap.businesses.length, events: snap.events.length, specials: snap.specials.length, pushed };
}

function quietHours(now = new Date()) {
  const h = Number(orlandoNow(now).slice(11, 13));
  return h < 8 || h >= 21;
}

function fmtDay(local: string) {
  if (!local) return '';
  const d = new Date(local + 'Z');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Alert subscribers about items published since the last alert run. */
async function notifyNew(env: Env, snap: Snapshot): Promise<number> {
  const stored = await env.LAO.get(NOTIFIED_KEY);
  const current = { events: snap.events.map((e) => e.id), specials: snap.specials.map((s) => s.id) };
  if (!stored) {
    // first run: remember what exists, don't blast the whole catalog
    await env.LAO.put(NOTIFIED_KEY, JSON.stringify(current));
    return 0;
  }
  if (quietHours()) return 0; // hold until morning; ids stay "un-notified"
  const seen = JSON.parse(stored) as { events: string[]; specials: string[] };
  const sE = new Set(seen.events), sS = new Set(seen.specials);
  const dayAgo = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  const newEvents = snap.events.filter((e) => !sE.has(e.id) && e.published >= dayAgo);
  const newSpecials = snap.specials.filter((s) => !sS.has(s.id) && s.published >= dayAgo);
  await env.LAO.put(NOTIFIED_KEY, JSON.stringify(current));
  if (!newEvents.length && !newSpecials.length) return 0;

  const subs = await listSubscribers(env.LAO);
  const outbox = new Map<string, { msg: PushMessage; tokens: string[] }>();
  const queue = (msg: PushMessage, token: string) => {
    const key = JSON.stringify(msg);
    const slot = outbox.get(key) ?? { msg, tokens: [] };
    slot.tokens.push(token);
    outbox.set(key, slot);
  };
  for (const s of subs) {
    const ev = newEvents.filter((e) => wants(s, 'events', e.city));
    if (ev.length) queue(eventMessage(ev), s.token);
    const sp = newSpecials.filter((x) => wants(s, 'specials', x.city));
    if (sp.length) queue(specialMessage(sp), s.token);
  }
  let n = 0;
  for (const { msg, tokens } of outbox.values()) n += await send(env.LAO, tokens, msg, env.EXPO_ACCESS_TOKEN);
  return n;
}

export function eventMessage(ev: Event[]): PushMessage {
  if (ev.length === 1) {
    const e = ev[0];
    return {
      title: `New event: ${e.title}`,
      body: [fmtDay(e.start), e.startTime, e.venue || e.city].filter(Boolean).join(' · '),
      data: { type: 'event', id: e.id },
    };
  }
  return {
    title: `${plural(ev.length, 'A new event', 'new events')} around town`,
    body: ev.slice(0, 3).map((e) => e.title).join(', ') + (ev.length > 3 ? ' and more' : ''),
    data: { type: 'events' },
  };
}

export function specialMessage(sp: Special[]): PushMessage {
  if (sp.length === 1) {
    const s = sp[0];
    return { title: `New special at ${s.businessName}`, body: s.title, data: { type: 'special', id: s.id } };
  }
  return {
    title: `${sp.length} new local specials`,
    body: sp.slice(0, 3).map((s) => s.businessName).join(', ') + (sp.length > 3 ? ' and more' : ''),
    data: { type: 'specials' },
  };
}

/** Events that overlap the coming Saturday/Sunday (Orlando time). */
export function weekendEvents(snap: Snapshot, now = new Date()): Event[] {
  const today = new Date(orlandoNow(now).slice(0, 10) + 'T00:00:00Z');
  const dow = today.getUTCDay();
  const sat = new Date(today);
  sat.setUTCDate(today.getUTCDate() + ((6 - dow + 7) % 7));
  const sun = new Date(sat);
  sun.setUTCDate(sat.getUTCDate() + 1);
  const s = sat.toISOString().slice(0, 10), e = sun.toISOString().slice(0, 10);
  return snap.events.filter((x) => x.start.slice(0, 10) <= e && (x.end || x.start).slice(0, 10) >= s);
}

async function notifyWeekend(env: Env): Promise<number> {
  const snap = await readSnapshot(env);
  if (!snap) return 0;
  const all = weekendEvents(snap);
  if (!all.length) return 0;
  const subs = await listSubscribers(env.LAO);
  const outbox = new Map<string, { msg: PushMessage; tokens: string[] }>();
  for (const s of subs as Subscriber[]) {
    if (!s.topics.includes('weekend')) continue;
    const mine = s.areas.length ? all.filter((e) => !e.city || s.areas.includes(e.city)) : all;
    if (!mine.length) continue;
    const where = s.areas.length === 1 ? s.areas[0] : 'Orlando';
    const msg: PushMessage = {
      title: `This weekend around ${where}`,
      body: `${plural(mine.length, '1 thing', 'things')} to do: ${mine.slice(0, 2).map((e) => e.title).join(', ')}${mine.length > 2 ? ' and more' : ''}`,
      data: { type: 'weekend' },
    };
    const key = JSON.stringify(msg);
    const slot = outbox.get(key) ?? { msg, tokens: [] };
    slot.tokens.push(s.token);
    outbox.set(key, slot);
  }
  let n = 0;
  for (const { msg, tokens } of outbox.values()) n += await send(env.LAO, tokens, msg, env.EXPO_ACCESS_TOKEN);
  return n;
}

async function readJson(req: Request): Promise<unknown> {
  try {
    const t = await req.text();
    if (t.length > 4000) return null;
    return JSON.parse(t);
  } catch {
    return null;
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

    if (req.method === 'GET' && url.pathname === '/v1/snapshot') {
      const raw = await env.LAO.get(SNAP_KEY);
      if (!raw) return json({ error: 'Directory data is being prepared. Try again in a minute.' }, 503);
      const etag = '"' + (JSON.parse(raw) as Snapshot).generatedAt + '"';
      if (req.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers: { ETag: etag, ...CORS } });
      return new Response(raw, {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ETag: etag, 'Cache-Control': 'public, max-age=120', ...CORS },
      });
    }

    // Small public endpoint for the website homepage ("Eat, Drink and Deals")
    if (req.method === 'GET' && url.pathname === '/v1/specials') {
      const snap = await readSnapshot(env);
      if (!snap) return json({ specials: [] }, 503);
      const cats = new Map(snap.categories.map((c) => [c.id, c.name]));
      const biz = new Map(snap.businesses.map((b) => [b.id, b]));
      const specials = snap.specials.map((s) => {
        const b = biz.get(s.businessId);
        return { id: s.id, title: s.title, businessName: s.businessName, city: s.city, image: s.image, expires: s.expires,
          category: b ? cats.get(b.categoryId) ?? '' : '', webUrl: s.webUrl, businessUrl: b?.webUrl ?? '',
          description: s.description, location: s.location, venue: s.venue, starts: s.starts, published: s.published };
      });
      return json({ generatedAt: snap.generatedAt, specials }, 200, { 'Cache-Control': 'public, max-age=300' });
    }

    if (req.method === 'GET' && url.pathname === '/v1/health') {
      const s = await readSnapshot(env);
      const last = await env.LAO.get('lastRun');
      const lastRun = last ? JSON.parse(last) : null;
      return json(s ? { ok: true, generatedAt: s.generatedAt, businesses: s.businesses.length, events: s.events.length, specials: s.specials.length, lastScheduledRun: lastRun } : { ok: false, lastScheduledRun: lastRun });
    }

    if (req.method === 'POST' && url.pathname === '/v1/push/register') {
      const sub = sanitizeSubscriber(await readJson(req), AREAS);
      if (!sub) return json({ error: 'invalid registration' }, 400);
      await env.LAO.put('tok:' + sub.token, JSON.stringify(sub));
      return json({ ok: true });
    }

    if (req.method === 'POST' && url.pathname === '/v1/push/unregister') {
      const b = (await readJson(req)) as { token?: unknown } | null;
      if (!b || !validToken(b.token)) return json({ error: 'invalid token' }, 400);
      await env.LAO.delete('tok:' + b.token);
      return json({ ok: true });
    }

    if (url.pathname.startsWith('/v1/admin/')) {
      if (!isAdmin(req, env)) return json({ error: 'unauthorized' }, 401);
      if (req.method === 'POST' && url.pathname === '/v1/admin/refresh') {
        try {
          const r = await refresh(env, { notify: false });
          await env.LAO.put('lastRun', JSON.stringify({ at: new Date().toISOString(), ok: true, via: 'admin' }));
          return json({ ok: true, ...r });
        } catch (e) {
          return json({ ok: false, error: String(e) }, 500);
        }
      }
      if (req.method === 'POST' && url.pathname === '/v1/admin/notify') {
        const b = (await readJson(req)) as { title?: string; body?: string; area?: string; topic?: Topic } | null;
        if (!b?.title || !b.body) return json({ error: 'title and body required' }, 400);
        const subs = (await listSubscribers(env.LAO)).filter((s) => !b.area || !s.areas.length || s.areas.includes(b.area));
        const n = await send(env.LAO, subs.map((s) => s.token), { title: String(b.title).slice(0, 80), body: String(b.body).slice(0, 180), data: { type: 'home' } }, env.EXPO_ACCESS_TOKEN);
        return json({ ok: true, sent: n, subscribers: subs.length });
      }
    }

    return json({ error: 'not found' }, 404);
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: Ctx) {
    if (event.cron === WEEKEND_CRON) {
      ctx.waitUntil(notifyWeekend(env));
      return;
    }
    ctx.waitUntil(
      refresh(env, { notify: true })
        .then(() => env.LAO.put('lastRun', JSON.stringify({ at: new Date().toISOString(), ok: true })))
        .catch((e) => {
          console.error('refresh failed', e);
          return env.LAO.put('lastRun', JSON.stringify({ at: new Date().toISOString(), ok: false, error: String(e).slice(0, 300) }));
        })
    );
  },
};
