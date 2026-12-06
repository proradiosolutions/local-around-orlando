import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { C } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const tab = (icon: IconName, iconOn: IconName) => ({
  tabBarIcon: ({ color, focused }: { color: unknown; focused: boolean }) => <Ionicons name={focused ? iconOn : icon} size={24} color={String(color)} />,
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.blue,
        tabBarInactiveTintColor: '#8A97AB',
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11 },
        headerStyle: { backgroundColor: C.navy },
        headerTintColor: C.white,
        headerTitleStyle: { fontWeight: '800' },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false, ...tab('home-outline', 'home') }} />
      <Tabs.Screen name="explore" options={{ title: 'Directory', ...tab('search-outline', 'search') }} />
      <Tabs.Screen name="events" options={{ title: 'Events', ...tab('calendar-outline', 'calendar') }} />
      <Tabs.Screen name="deals" options={{ title: 'Specials', ...tab('pricetags-outline', 'pricetags') }} />
      <Tabs.Screen name="more" options={{ title: 'More', ...tab('menu-outline', 'menu') }} />
    </Tabs>
  );
}
