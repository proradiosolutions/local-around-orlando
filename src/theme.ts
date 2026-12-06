// Brand palette taken from the Local Around Orlando app icon + website.
export const C = {
  navy: '#01072C', // icon background
  ink: '#13233A', // body text / website navy
  muted: '#51617A',
  line: '#E4EAF2',
  bg: '#F4F7FB',
  card: '#FFFFFF',
  teal: '#11E8C0', // pin
  tealDark: '#06B894',
  coral: '#FD5D4B', // pin dot
  blue: '#0B5FC4', // website primary
  gold: '#FFC53D',
  goldDark: '#9A6A12',
  white: '#FFFFFF',
};

export const R = { sm: 10, md: 16, lg: 22, pill: 999 };

export const shadow = {
  shadowColor: '#13233A',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
} as const;

// Artwork colour per category (used when a listing has no photo)
export const CAT_STYLE: Record<string, { icon: string; color: string }> = {
  'restaurants-dining': { icon: 'restaurant', color: '#F2994A' },
  'shopping-1': { icon: 'bag-handle', color: '#BB6BD9' },
  'home-services-1': { icon: 'construct', color: '#2D9CDB' },
  'professional-services': { icon: 'briefcase', color: '#4F5D75' },
  'health-wellness-1': { icon: 'leaf', color: '#27AE60' },
  'things-to-do': { icon: 'ticket', color: '#EB5757' },
  'family-kids': { icon: 'happy', color: '#F2C94C' },
  'pet-services': { icon: 'paw', color: '#9B51E0' },
  'local-business': { icon: 'storefront', color: '#0B5FC4' },
};

export function catStyle(slug?: string) {
  return (slug && CAT_STYLE[slug]) || { icon: 'storefront', color: C.blue };
}
