// Shared shapes served by the Local Around Orlando data feed.
// The mobile app imports a copy of this file (app/src/types.ts) — keep them in sync.

export type Tier = 'partner' | 'featured' | 'basic' | 'unclaimed';

export interface Category {
  id: string;
  name: string;
  slug: string; // matches the website URL segment, e.g. "restaurants-dining"
  count: number;
}

export interface Business {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  tier: Tier;
  city: string;
  address: string;
  zip: string;
  phone: string;
  website: string;
  bookingLink: string;
  lat: number | null;
  lon: number | null;
  image: string; // absolute URL or ""
  about: string; // plain text
  tagline: string;
  hours: string[];
  payments: string[];
  social: { facebook?: string; instagram?: string; tiktok?: string; youtube?: string };
  webUrl: string; // full profile URL on the website
  claimUrl: string; // "" unless the listing is unclaimed
  updated: string; // ISO
}

export interface Event {
  id: string;
  title: string;
  start: string; // local Orlando time, "YYYY-MM-DDTHH:mm:ss"
  end: string; // local Orlando time or ""
  startTime: string; // as entered, e.g. "10:00 AM"
  endTime: string;
  venue: string;
  location: string;
  city: string;
  image: string;
  description: string; // plain text
  tags: string[];
  free: boolean;
  organizerUrl: string;
  webUrl: string;
  businessId: string; // poster's member id ("" for site staff posts)
  published: string; // ISO
}

export interface Special {
  id: string;
  title: string;
  businessId: string;
  businessName: string;
  venue: string;
  location: string;
  city: string;
  starts: string; // local "YYYY-MM-DDTHH:mm:ss"
  expires: string;
  image: string;
  description: string;
  webUrl: string;
  published: string;
}

export interface Story {
  id: string;
  title: string;
  image: string;
  excerpt: string;
  published: string;
  webUrl: string;
}

export interface Snapshot {
  generatedAt: string;
  site: string;
  areas: string[];
  categories: Category[];
  businesses: Business[];
  events: Event[];
  specials: Special[];
  stories: Story[];
}
