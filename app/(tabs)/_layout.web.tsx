import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { FloatingTabBar } from '@/components/jadidvand/FloatingTabBar';
import { MiniPlayer } from '@/components/jadidvand/MiniPlayer';

export default function TabLayout() {
  const { theme } = useUniwind();
  const background = useThemeColor('background');

  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Tabs
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: background },
        }}
      >
        <Tabs.Screen name="(home)" options={{ title: 'خانه' }} />
        <Tabs.Screen name="audios" options={{ title: 'صوت‌ها' }} />
        <Tabs.Screen name="videos" options={{ title: 'اکسپلور' }} />
        <Tabs.Screen name="ceremonies" options={{ title: 'مراسمات' }} />
        <Tabs.Screen name="more" options={{ title: 'بیشتر' }} />
      </Tabs>
      <MiniPlayer />
    </View>
  );
}
