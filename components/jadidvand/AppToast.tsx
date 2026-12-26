import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUiStore } from '@/lib/uiStore';

/**
 * Global top pill for blocked-action messages (profile-name gate, etc.).
 * Stays above every screen and auto-hides after ~3s.
 */
export function AppToast() {
  const insets = useSafeAreaInsets();
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 3200);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  return (
    <Animated.View
      key={toast.id}
      entering={FadeInDown.springify().damping(16).mass(0.7)}
      exiting={FadeOutUp.duration(240)}
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: insets.top + 8,
        left: 16,
        right: 16,
        alignItems: 'center',
        zIndex: 9999,
      }}
    >
      <View
        style={{
          flexDirection: 'row-reverse',
          alignItems: 'center',
          gap: 8,
          backgroundColor: 'rgba(17, 21, 26, 0.97)',
          borderWidth: 1,
          borderColor: 'rgba(239, 51, 64, 0.6)',
          borderRadius: 999,
          paddingHorizontal: 16,
          paddingVertical: 10,
          maxWidth: '94%',
          shadowColor: '#ef3340',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.4,
          shadowRadius: 14,
          elevation: 12,
        }}
      >
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#ff4654' }} />
        <Text
          className="font-vazir-medium"
          style={{ color: '#F2F1EE', fontSize: 12.5, textAlign: 'right', flexShrink: 1 }}
        >
          {toast.text}
        </Text>
      </View>
    </Animated.View>
  );
}
