import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

/**
 * Root wrapper that gives every screen the same animated load-in:
 * a gentle fade + slide-down so pages never pop in abruptly.
 */
export function PageEnter({
  children,
  style,
  delay = 0,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  delay?: number;
}) {
  return (
    <Animated.View
      style={[{ flex: 1 }, style]}
      entering={FadeInDown.delay(delay).duration(400)}
    >
      {children}
    </Animated.View>
  );
}
