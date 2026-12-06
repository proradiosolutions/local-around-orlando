import type { Tier } from './types';

// Category Partners first, then Featured, then free listings (same order as the website)
export const TIER_RANK: Record<Tier, number> = { partner: 0, featured: 1, basic: 2, unclaimed: 3 };
