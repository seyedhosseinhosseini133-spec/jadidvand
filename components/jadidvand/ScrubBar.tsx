import { useState } from 'react';
import {
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { formatDuration } from '@/lib/jadidvandTypes';

interface ScrubBarProps {
  /** Current playback progress in the 0..1 range. */
  progress: number;
  /** Current position in seconds. */
  position: number;
  /** Total duration in seconds. */
  duration: number;
  /** Called when the user commits a seek (release / tap). Receives a 0..1 ratio. */
  onSeek: (ratio: number) => void;
  /** Called continuously while the user is dragging. */
  onScrub?: (ratio: number) => void;
  /** Called once when the user starts dragging (press down). */
  onScrubStart?: () => void;
  color?: string;
  trackColor?: string;
  /** Height of the visible track. */
  height?: number;
  /** Show position / duration labels under the bar. */
  showTimes?: boolean;
  /** Show a floating time bubble above the thumb while dragging. */
  showBubble?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animated seek bar that supports both tap-to-seek and drag-to-scrub
 * through the responder system, so it behaves the same on touch and mouse.
 */
export function ScrubBar({
  progress,
  position,
  duration,
  onSeek,
  onScrub,
  onScrubStart,
  color = '#ef3340',
  trackColor = 'rgba(255,255,255,0.16)',
  height = 5,
  showTimes = false,
  showBubble = true,
  style,
}: ScrubBarProps) {
  const [barWidth, setBarWidth] = useState(0);
  const [dragRatio, setDragRatio] = useState<number | null>(null);

  const dragging = useSharedValue(0);
  const thumbScale = useSharedValue(1);

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const clampedProgress = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const effective = dragRatio ?? clampedProgress;
  const enabled = safeDuration > 0 && barWidth > 0;

  const ratioFromEvent = (e: GestureResponderEvent): number | null => {
    if (!enabled) return null;
    const { locationX } = e.nativeEvent;
    if (!Number.isFinite(locationX)) return null;
    return Math.min(1, Math.max(0, locationX / barWidth));
  };

  const settle = () => {
    dragging.value = withSpring(0, { damping: 18, stiffness: 320 });
    thumbScale.value = withSpring(1, { damping: 16, stiffness: 280 });
  };

  const handleGrant = (e: GestureResponderEvent) => {
    const ratio = ratioFromEvent(e);
    if (ratio === null) return;
    setDragRatio(ratio);
    dragging.value = withSpring(1, { damping: 18, stiffness: 320 });
    thumbScale.value = withSpring(1.5, { damping: 14, stiffness: 300 });
    onScrubStart?.();
    onScrub?.(ratio);
  };

  const handleMove = (e: GestureResponderEvent) => {
    const ratio = ratioFromEvent(e);
    if (ratio === null) return;
    setDragRatio(ratio);
    onScrub?.(ratio);
  };

  const handleRelease = (e: GestureResponderEvent) => {
    const ratio = ratioFromEvent(e) ?? dragRatio;
    setDragRatio(null);
    settle();
    if (ratio !== null) onSeek(ratio);
  };

  const handleCancel = () => {
    setDragRatio(null);
    settle();
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Number.isFinite(w) && w > 0) setBarWidth(w);
  };

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: thumbScale.value }],
  }));

  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: dragging.value,
    transform: [
      { translateY: (1 - dragging.value) * 10 },
      { scale: 0.8 + dragging.value * 0.2 },
    ],
  }));

  const safePosition = Number.isFinite(position) && position >= 0 ? position : 0;
  const previewSeconds =
    dragRatio !== null ? dragRatio * safeDuration : safePosition;

  const thumbSize = 14;
  const thumbLeft = Math.min(
    Math.max(effective * barWidth - thumbSize / 2, -thumbSize / 2),
    Math.max(barWidth - thumbSize / 2, -thumbSize / 2),
  );
  const bubbleLeft = Math.min(
    Math.max(effective * barWidth - 34, 0),
    Math.max(barWidth - 68, 0),
  );

  return (
    <View style={[{ width: '100%' }, style]}>
      {showBubble ? (
        <View style={{ height: 26, justifyContent: 'flex-end' }} pointerEvents="none">
          <Animated.View
            style={[
              bubbleStyle,
              {
                position: 'absolute',
                left: bubbleLeft,
                bottom: 2,
                backgroundColor: 'rgba(12, 14, 18, 0.92)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.16)',
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 3,
              },
            ]}
          >
            <Text className="font-vazir-medium" style={{ color: '#F2F1EE', fontSize: 11 }}>
              {formatDuration(previewSeconds)}
            </Text>
          </Animated.View>
        </View>
      ) : null}

      <View
        onLayout={handleLayout}
        onStartShouldSetResponder={() => enabled}
        onMoveShouldSetResponder={() => enabled}
        onResponderGrant={handleGrant}
        onResponderMove={handleMove}
        onResponderRelease={handleRelease}
        onResponderTerminate={handleCancel}
        style={{ paddingVertical: 10, justifyContent: 'center' }}
        accessibilityRole="adjustable"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(effective * 100) }}
      >
        <View
          pointerEvents="none"
          style={{
            height,
            borderRadius: 999,
            backgroundColor: trackColor,
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: `${effective * 100}%`,
              backgroundColor: color,
              borderRadius: 999,
            }}
          />
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: thumbLeft,
                width: thumbSize,
                height: thumbSize,
                borderRadius: thumbSize / 2,
                backgroundColor: color,
                borderWidth: 2.5,
                borderColor: 'rgba(255,255,255,0.92)',
              },
              thumbStyle,
            ]}
          />
        </View>
      </View>

      {showTimes ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
          <Text className="font-vazir" style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>
            {formatDuration(previewSeconds)}
          </Text>
          <Text className="font-vazir" style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>
            {formatDuration(safeDuration)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
