import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra ?? {}) as { feedUrl?: string; site?: string; eas?: { projectId?: string } };

export const FEED_URL = (extra.feedUrl || '').replace(/\/$/, '');
export const SITE = (extra.site || 'https://www.localaroundorlando.com').replace(/\/$/, '');
export const EAS_PROJECT_ID = extra.eas?.projectId || (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId || '';

export const LINKS = {
  join: SITE + '/join',
  submit: SITE + '/submit-event',
  about: SITE + '/about',
  contact: SITE + '/about/contact',
  privacy: SITE + '/about/privacy',
  postSpecial: SITE + '/submit-event?type=special',
  newsletter: SITE + '/newsletter',
};
