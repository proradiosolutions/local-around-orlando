// Event times arrive as naive Orlando-local strings ("2026-12-05T10:00:00").
// We compare them against "now in Orlando" so the app is right even when the
// phone is set to another time zone (visitors, travel).

export function orlandoNow(d = new Date()): string {
  try {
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
  } catch {
    const z = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:00`;
  }
}

export function today(): string {
  return orlandoNow().slice(0, 10);
}

/** Parse a naive local string as a calendar date (no tz shift) for display. */
export function asDate(local: string): Date {
  const [d, t = '00:00:00'] = local.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  return new Date(y, (m || 1) - 1, day || 1, hh || 0, mm || 0);
}

export function addDays(day: string, n: number): string {
  const d = asDate(day);
  d.setDate(d.getDate() + n);
  const z = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function fmtDay(local: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return local ? asDate(local).toLocaleDateString('en-US', opts) : '';
}

export function weekendRange(): [string, string] {
  const t = today();
  const dow = asDate(t).getDay(); // 0 Sun … 6 Sat
  const sat = dow === 0 ? addDays(t, -1) : addDays(t, (6 - dow + 7) % 7);
  return [sat, addDays(sat, 1)];
}

/** Does [start,end] (local strings) overlap the day range [from,to] (YYYY-MM-DD)? */
export function overlaps(start: string, end: string, from: string, to: string) {
  const s = start.slice(0, 10);
  const e = (end || start).slice(0, 10);
  return s <= to && e >= from;
}

export function whenLabel(start: string, end: string, startTime: string): string {
  const t = today();
  const s = start.slice(0, 10);
  const e = (end || start).slice(0, 10);
  if (s < t && e >= t) return `Now through ${fmtDay(e, { month: 'short', day: 'numeric' })}`;
  const day = s === t ? 'Today' : s === addDays(t, 1) ? 'Tomorrow' : fmtDay(start);
  const multi = e > s ? ` – ${fmtDay(e, { month: 'short', day: 'numeric' })}` : '';
  return [day + multi, startTime].filter(Boolean).join(' · ');
}

export function relTime(iso: string) {
  if (!iso) return '';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
