// Minimal Brilliant Directories REST client. Runs only inside the worker —
// the API key never reaches the app.

import type { Raw } from './transform';

export interface BDConfig {
  site: string; // https://www.localaroundorlando.com
  apiKey: string;
}

interface BDPage {
  status: string;
  message: Raw[] | Raw | string;
  next_page?: string | null;
  total_pages?: number | string;
}

const MAX_PAGES = 30; // 3,000 records per resource is plenty for one metro directory

async function getPage(cfg: BDConfig, path: string, params: Record<string, string>): Promise<BDPage> {
  const url = new URL(cfg.site.replace(/\/$/, '') + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url.toString(), {
      headers: { 'X-Api-Key': cfg.apiKey, Accept: 'application/json' },
    });
    if (res.status === 429) {
      // BD default limit is 100 req/min; wait and retry
      await new Promise((r) => setTimeout(r, 15000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`BD ${path} HTTP ${res.status}`);
    return (await res.json()) as BDPage;
  }
  throw new Error(`BD ${path} rate limited`);
}

/** Fetch every record of a list endpoint, following BD's cursor pagination. */
export async function getAll(cfg: BDConfig, path: string, params: Record<string, string> = {}): Promise<Raw[]> {
  const out: Raw[] = [];
  let page: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const p = await getPage(cfg, path, { limit: '100', ...params, ...(page ? { page } : {}) });
    if (p.status !== 'success') {
      // BD answers "not found" style errors with status=error and a string message when a list is empty
      if (typeof p.message === 'string' && /not found|no record/i.test(p.message)) break;
      throw new Error(`BD ${path}: ${typeof p.message === 'string' ? p.message : 'error'}`);
    }
    const rows = Array.isArray(p.message) ? p.message : p.message && typeof p.message === 'object' ? [p.message] : [];
    out.push(...rows);
    if (!p.next_page || rows.length === 0) break;
    page = String(p.next_page);
  }
  return out;
}

export const BD = {
  categories: (cfg: BDConfig) => getAll(cfg, '/api/v2/list_professions/get'),
  members: (cfg: BDConfig) => getAll(cfg, '/api/v2/user/get', { property: 'active', property_value: '2', property_operator: '=' }),
  posts: (cfg: BDConfig, dataId: number) =>
    getAll(cfg, '/api/v2/data_posts/get', { property: 'data_id', property_value: String(dataId), property_operator: '=' }),
};

// Post type ids (data_id) on localaroundorlando.com
export const POST_TYPES = { coupon: 7, event: 8, blog: 14 } as const;
