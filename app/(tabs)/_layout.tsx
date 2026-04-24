import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { MicroMetroRenderProvider } from '@/lib/micro-metro-render-state';

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <MicroMetroRenderProvider>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
          headerShown: false,
          tabBarButton: HapticTab,
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color }) => <IconSymbol size={28} name="house.fill" color={color} />,
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: 'Explore',
            tabBarIcon: ({ color }) => (
              <IconSymbol size={28} name="paperplane.fill" color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="micro-metro"
          options={{
            title: 'Micro Metro',
            tabBarIcon: ({ color }) => (
              <IconSymbol size={28} name="chevron.left.forwardslash.chevron.right" color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="generated-app"
          options={{
            title: 'Rendered',
            tabBarIcon: ({ color }) => <IconSymbol size={28} name="play.fill" color={color} />,
          }}
        />
      </Tabs>
    </MicroMetroRenderProvider>
  );
}
