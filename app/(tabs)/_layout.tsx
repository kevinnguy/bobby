import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: {
          backgroundColor: '#ffffff',
        },
        headerTintColor: '#172026',
      }}>
      <Stack.Screen name="index" options={{ title: 'Mini Apps' }} />
      <Stack.Screen name="mini-app/[appId]" options={{ title: 'Mini App' }} />
      <Stack.Screen name="mini-app-viewer" options={{ headerShown: false }} />
      <Stack.Screen name="micro-metro" options={{ title: 'Mini App Settings' }} />
      <Stack.Screen name="generated-app" options={{ title: 'Rendered' }} />
    </Stack>
  );
}
