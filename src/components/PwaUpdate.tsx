import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, glow, radius } from '@/lib/theme';

/** Registers the service worker (web) and shows a reload banner when a new
 *  version of the app has been deployed. */
export default function PwaUpdate() {
  const [updateReady, setUpdateReady] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    let cancelled = false;

    /** Tell the SW which same-origin resources this page loaded, so even a
     *  first visit (assets fetched before the SW took control) works offline. */
    const cacheCurrentAssets = () => {
      const sw = navigator.serviceWorker.controller;
      if (!sw) return false;
      const urls = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((n) => n.startsWith(window.location.origin) && !n.endsWith('/sw.js'));
      sw.postMessage({ type: 'CACHE_URLS', urls: [...new Set(urls)] });
      return true;
    };

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js');
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller && !cancelled) {
              setUpdateReady(true);
            }
          });
        });
      } catch {
        // Service worker registration failed silently
      }

      try {
        await navigator.serviceWorker.ready;
      } catch {
        return;
      }
      if (cancelled) return;

      if (!cacheCurrentAssets()) {
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => {
            if (!cancelled) cacheCurrentAssets();
          },
          { once: true }
        );
      }
      // Second pass once late resources (fonts, lazy chunks) have settled.
      setTimeout(() => {
        if (!cancelled) cacheCurrentAssets();
      }, 4000);
    };

    void register();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!updateReady) return null;

  return (
    <View style={[styles.banner, { bottom: Math.max(insets.bottom, 14) }]}>
      <Text style={styles.text}>UPDATE READY</Text>
      <Pressable style={styles.button} onPress={() => window.location.reload()}>
        <Text style={styles.buttonText}>RELOAD</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,229,255,0.10)',
    borderColor: C.cyanSoft,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 16,
    ...glow(C.cyan, 18, 0.35),
  },
  text: {
    fontFamily: F.display,
    color: C.cyan,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.6,
  },
  button: {
    backgroundColor: C.cyan,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  buttonText: {
    fontFamily: F.display,
    color: '#000000',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
});
