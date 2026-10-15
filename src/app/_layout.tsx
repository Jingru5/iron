import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import PwaUpdate from '@/components/PwaUpdate';
import { initSync } from '@/lib/sync';
import { C } from '@/lib/theme';

export default function RootLayout() {
  useEffect(() => {
    initSync();
  }, []);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />
        <PwaUpdate />
      </View>
    </SafeAreaProvider>
  );
}
