import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useUniwind } from 'uniwind';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  elevated?: boolean;
  rounded?: number;
}

export function GlassCard({
  children,
  className = '',
  contentClassName = '',
  style,
  intensity = 28,
  elevated = false,
  rounded = 22,
}: GlassCardProps) {
  const { theme } = useUniwind();
  const isDark = theme === 'dark';

  const bgColor = isDark
    ? elevated
      ? 'rgba(28, 30, 36, 0.78)'
      : 'rgba(22, 24, 29, 0.68)'
    : elevated
      ? 'rgba(255, 255, 255, 0.88)'
      : 'rgba(255, 255, 255, 0.72)';

  const borderColor = isDark
    ? elevated
      ? 'rgba(212, 175, 106, 0.24)'
      : 'rgba(255, 255, 255, 0.1)'
    : elevated
      ? 'rgba(154, 116, 50, 0.22)'
      : 'rgba(20, 20, 24, 0.08)';

  const shadowStyle: ViewStyle = elevated
    ? {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: isDark ? 0.42 : 0.1,
        shadowRadius: 20,
        elevation: 8,
      }
    : {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: isDark ? 0.28 : 0.06,
        shadowRadius: 12,
        elevation: 3,
      };

  return (
    <View className={className} style={[shadowStyle, { borderRadius: rounded }, style]}>
      <View
        style={{
          borderRadius: rounded,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor,
          backgroundColor: Platform.OS === 'web' ? bgColor : 'transparent',
        }}
      >
        {Platform.OS !== 'web' ? (
          <BlurView
            intensity={intensity}
            tint={isDark ? 'dark' : 'light'}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          />
        ) : null}
        <View
          className={contentClassName}
          style={{
            backgroundColor: Platform.OS === 'web' ? 'transparent' : bgColor,
          }}
        >
          {children}
        </View>
      </View>
    </View>
  );
}
