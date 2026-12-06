import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DataProvider, useData } from '../src/data';
import { routeFor, syncPush } from '../src/notifications';
import { PrefsProvider, usePrefs } from '../src/prefs';
import { C } from '../src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Bootstrap() {
  const { status } = useData();
  const { prefs, loaded } = usePrefs();

  // Hide the splash once we have something to show (cached or fresh)
  useEffect(() => {
    if (status !== 'loading' && loaded) SplashScreen.hideAsync().catch(() => {});
  }, [status, loaded]);

  // Keep the push registration in step with the user's area/topics
  useEffect(() => {
    if (loaded && prefs.notify) syncPush({ enabled: true, area: prefs.area, topics: prefs.topics, ask: false });
  }, [loaded, prefs.notify, prefs.area, prefs.topics]);

  // Open the right screen when a notification is tapped (incl. cold start)
  useEffect(() => {
    const go = (r: Notifications.NotificationResponse | null) => {
      const to = routeFor(r?.notification.request.content.data as Record<string, unknown> | undefined);
      if (to) router.push(to as never);
    };
    Notifications.getLastNotificationResponseAsync().then(go).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(go);
    return () => sub.remove();
  }, []);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PrefsProvider>
        <DataProvider>
          <Bootstrap />
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerTintColor: C.blue,
              headerTitleStyle: { color: C.ink, fontWeight: '800' },
              headerBackButtonDisplayMode: 'minimal',
              // Solid header so photos and logos start below it instead of sliding under the glass bar on iOS 26
              headerTransparent: false,
              headerBlurEffect: undefined,
              headerStyle: { backgroundColor: C.bg },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: C.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="business/[id]" options={{ title: '' }} />
            <Stack.Screen name="event/[id]" options={{ title: 'Event' }} />
            <Stack.Screen name="special/[id]" options={{ title: 'Special' }} />
          </Stack>
        </DataProvider>
      </PrefsProvider>
    </SafeAreaProvider>
  );
}
