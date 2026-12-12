import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { colors } from '@carevisit/shared';
import { fontFiles } from '../i18n/fonts';
import { loadSession, onAccountChange, useSessionState } from '../lib/session';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();
// Never show one person's data to the next person who signs in.
onAccountChange(() => {
  queryClient.clear();
});
void loadSession();

export default function RootLayout() {
  const { ready: sessionReady, session } = useSessionState();
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const ready = sessionReady && (fontsLoaded || fontError !== null);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: colors.white },
        }}
      >
        <Stack.Protected guard={Boolean(session)}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
