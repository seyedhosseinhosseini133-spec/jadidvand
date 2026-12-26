import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';

import { ReelPlayer } from '@/components/jadidvand/ReelPlayer';
import { ErrorStateView } from '@/components/jadidvand/StateViews';
import { fetchVideoDetail } from '@/lib/jadidvandApi';
import { goBackOrReplace } from '@/lib/navigation';
import { writeShared } from '@/lib/sharedValue';

function navigateBack() {
  goBackOrReplace('/(tabs)/videos');
}

export default function VideoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const videoId = Number(id);
  const insets = useSafeAreaInsets();
  const background = useThemeColor('background');

  const [sceneHeight, setSceneHeight] = useState(0);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['video-detail', videoId],
    queryFn: () => fetchVideoDetail(videoId),
    enabled: Number.isFinite(videoId) && videoId > 0,
  });

  /* 0 = fully shown, 1 = fully closed. Starts closed and springs open. */
  const reveal = useSharedValue(1);

  useEffect(() => {
    writeShared(reveal, () => withTiming(0, { duration: 440, easing: Easing.out(Easing.cubic) }));
  }, [reveal]);

  const close = () => {
    writeShared(reveal, () =>
      withTiming(1, { duration: 280, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) runOnJS(navigateBack)();
      }),
    );
  };

  const cardStyle = useAnimatedStyle(() => ({
    opacity: 1 - reveal.value,
    borderRadius: reveal.value * 28,
    transform: [{ scale: 1 - reveal.value * 0.12 }, { translateY: reveal.value * 48 }],
  }));

  return (
    <View
      style={{ flex: 1, backgroundColor: background }}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (Number.isFinite(h) && h > 0) setSceneHeight(h);
      }}
    >
      <Animated.View
        style={[
          {
            flex: 1,
            backgroundColor: '#000000',
            overflow: 'hidden',
          },
          cardStyle,
        ]}
      >
        {isLoading || sceneHeight <= 0 ? (
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            <ActivityIndicator size="large" color="#ff4654" />
          </View>
        ) : isError || !data ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <ErrorStateView
              message={error instanceof Error ? error.message : undefined}
              onRetry={() => void refetch()}
            />
          </View>
        ) : (
          <ReelPlayer
            item={{
              id: data.id,
              title: data.title,
              style: data.style,
              thumbnail: data.thumbnail,
              pageUrl: data.pageUrl,
            }}
            active
            height={sceneHeight}
            bottomInset={Math.max(insets.bottom, 12) + 10}
            onClose={close}
          />
        )}
      </Animated.View>
    </View>
  );
}
