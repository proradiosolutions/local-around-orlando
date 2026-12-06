// Minimal Cloudflare Workers runtime types so the project type-checks
// without extra packages. (Swap for @cloudflare/workers-types if you prefer.)

export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  list(opts?: { prefix?: string; cursor?: string; limit?: number }): Promise<{
    keys: { name: string }[];
    list_complete: boolean;
    cursor?: string;
  }>;
}

export interface Env {
  LAO: KV; // KV namespace: snapshot + push subscribers
  BD_SITE: string; // https://www.localaroundorlando.com
  BD_API_KEY: string; // secret
  ADMIN_TOKEN: string; // secret, protects /v1/admin/*
  EXPO_ACCESS_TOKEN?: string; // optional secret (Expo "enhanced push security")
}

export interface ScheduledEvent {
  cron: string;
  scheduledTime: number;
}

export interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}
