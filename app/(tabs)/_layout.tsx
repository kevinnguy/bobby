import { Stack } from 'expo-router';

import { isFadeRestoreTransition } from '@/lib/last-viewed-route';

type RestoreRoute = {
  params?: {
    restoreTransition?: string | string[];
  };
};

function usesFadeRestoreTransition(route: RestoreRoute): boolean {
  return isFadeRestoreTransition(route.params?.restoreTransition);
}

export default function AppLayout() {
  return (
    <Stack
      screenOptions={({ route }) => ({
        animation: usesFadeRestoreTransition(route) ? 'fade' : 'default',
        headerShadowVisible: false,
        headerStyle: {
          backgroundColor: '#ffffff',
        },
        headerTintColor: '#172026',
      })}>
      <Stack.Screen
        name="index"
        options={{ animationTypeForReplace: 'pop', title: 'Mini Apps' }}
      />
      <Stack.Screen name="mini-app/[appId]" options={{ title: 'Mini App' }} />
      <Stack.Screen name="mini-app-viewer" options={{ headerShown: false }} />
      <Stack.Screen name="app-settings" options={{ title: 'App Settings' }} />
      <Stack.Screen name="generated-app" options={{ title: 'Rendered' }} />
    </Stack>
  );
}
