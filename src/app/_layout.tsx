import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import PwaUpdate from '@/components/PwaUpdate';
import { AuthProvider, useAuth } from '@/lib/auth';
import { initSync } from '@/lib/sync';
import { supabaseConfigured } from '@/lib/supabase';
import { C, F, textGlow } from '@/lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { session, ready } = useAuth();
  const authed = !supabaseConfigured || Boolean(session);

  // Sync only once there is a session; RLS rejects unauthenticated writes.
  useEffect(() => {
    if (authed) initSync();
  }, [authed]);

  if (!ready) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <Text style={[styles.wordmark, { color: C.green }, textGlow(C.green, 16, 0.7)]}>IRON</Text>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Protected guard={authed}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={!authed}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
      <PwaUpdate />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: C.bg },
  splash: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: { fontFamily: F.display, fontSize: 34, fontWeight: '700', letterSpacing: 10 },
});
