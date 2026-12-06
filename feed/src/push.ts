// Expo push notifications. Devices register their Expo push token with
// their area + topic preferences; the worker fans messages out in batches.

import type { KV } from './env';

export type Topic = 'events' | 'specials' | 'weekend';

export interface Subscriber {
  token: string;
  areas: string[]; // empty = all areas
  topics: Topic[];
  platform: string;
  updated: string;
}

export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

const TOKEN_RE = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,}\]$/;
export const ALL_TOPICS: Topic[] = ['events', 'specials', 'weekend'];

export function validToken(t: unknown): t is string {
  return typeof t === 'string' && TOKEN_RE.test(t);
}

export function sanitizeSubscriber(body: unknown, areasAllowed: string[]): Subscriber | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (!validToken(b.token)) return null;
  const areas = Array.isArray(b.areas) ? b.areas.filter((a): a is string => typeof a === 'string' && areasAllowed.includes(a)) : [];
  const topics = Array.isArray(b.topics)
    ? b.topics.filter((t): t is Topic => ALL_TOPICS.includes(t as Topic))
    : ALL_TOPICS.slice();
  return {
    token: b.token,
    areas,
    topics,
    platform: typeof b.platform === 'string' ? b.platform.slice(0, 10) : '',
    updated: new Date().toISOString(),
  };
}

export async function listSubscribers(kv: KV): Promise<Subscriber[]> {
  const out: Subscriber[] = [];
  let cursor: string | undefined;
  do {
    const page = await kv.list({ prefix: 'tok:', cursor });
    for (const k of page.keys) {
      const v = await kv.get(k.name);
      if (v) {
        try {
          out.push(JSON.parse(v) as Subscriber);
        } catch {
          /* skip corrupt entry */
        }
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return out;
}

export function wants(s: Subscriber, topic: Topic, city: string): boolean {
  if (!s.topics.includes(topic)) return false;
  if (!s.areas.length || !city) return true;
  return s.areas.includes(city);
}

/** Send one message to many tokens. Removes tokens Expo reports as dead. */
export async function send(kv: KV, tokens: string[], msg: PushMessage, accessToken?: string): Promise<number> {
  let sent = 0;
  for (let i = 0; i < tokens.length; i += 100) {
    const batch = tokens.slice(i, i + 100);
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(
        batch.map((to) => ({ to, title: msg.title, body: msg.body, data: msg.data ?? {}, sound: 'default', channelId: 'default' }))
      ),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
    (json.data ?? []).forEach((t, k) => {
      if (t.status === 'ok') sent++;
      else if (t.details?.error === 'DeviceNotRegistered') void kv.delete('tok:' + batch[k]);
    });
  }
  return sent;
}

export function plural(n: number, one: string, many: string) {
  return n === 1 ? one : `${n} ${many}`;
}
