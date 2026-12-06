import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform, Share } from 'react-native';
import { C } from './theme';

export function call(phone: string) {
  const digits = phone.replace(/[^0-9+]/g, '');
  if (digits) Linking.openURL(`tel:${digits}`);
}

export function directions(query: string, lat?: number | null, lon?: number | null) {
  const q = encodeURIComponent(query);
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${lat && lon ? `${lat},${lon}` : q}`
      : `https://www.google.com/maps/dir/?api=1&destination=${lat && lon ? `${lat},${lon}` : q}`;
  Linking.openURL(url);
}

/** In-app browser sheet — used for website-only flows (claiming, quotes, join). */
export function web(url: string) {
  if (!url) return;
  WebBrowser.openBrowserAsync(url, {
    controlsColor: C.blue,
    toolbarColor: C.white,
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  }).catch(() => Linking.openURL(url));
}

export function share(title: string, url: string) {
  Share.share(Platform.OS === 'ios' ? { title, url } : { title, message: `${title}\n${url}` }).catch(() => {});
}
