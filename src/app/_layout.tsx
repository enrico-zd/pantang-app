import '@/lib/notifications';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '@/constants/theme';
import { SessionProvider } from '@/lib/session';

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.greenDark,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="kebun" options={{ headerShown: false }} />
        <Stack.Screen name="checkin" options={{ title: 'Check-in' }} />
        <Stack.Screen name="koleksi" options={{ title: 'Koleksi panen' }} />
        <Stack.Screen name="pantangan" options={{ title: 'Pantangan & pengaturan' }} />
      </Stack>
    </SessionProvider>
  );
}
