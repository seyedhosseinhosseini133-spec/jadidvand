import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { CalendarDays, Headphones, Home, Menu, PlaySquare } from 'lucide-react-native';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

interface TabRoute {
  key: string;
  name: string;
  params?: object;
}

interface FloatingTabBarProps {
  state: {
    index: number;
    routes: TabRoute[];
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented: boolean;
    };
    navigate: (name: string, params?: object) => void;
  };
}

const TAB_CONFIG: Record<string, { label: string; icon: typeof Home }> = {
  '(home)': { label: 'خانه', icon: Home },
  audios: { label: 'صوت‌ها', icon: Headphones },
  videos: { label: 'ویدئوها', icon: PlaySquare },
  ceremonies: { label: 'مراسمات', icon: CalendarDays },
  more: { label: 'بیشتر', icon: Menu },
};

export function FloatingTabBar({ state, navigateToTab, navigation }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [accent, muted] = useThemeColor(['accent', 'muted']);

  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: bottomPad,
        zIndex: 50,
      }}
    >
      <View
        style={{
          borderRadius: 26,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: isDark ? 0.55 : 0.14,
          shadowRadius: 22,
          elevation: 12,
        }}
      >
        <View
          style={{
            borderRadius: 26,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(18, 18, 22, 0.08)',
            backgroundColor:
              Platform.OS === 'web'
                ? isDark
                  ? 'rgba(18, 20, 25, 0.88)'
                  : 'rgba(255, 255, 255, 0.92)'
                : 'transparent',
          }}
        >
          {Platform.OS !== 'web' ? (
            <BlurView
              intensity={45}
              tint={isDark ? 'dark' : 'light'}
              style={{ position: 'absolute', inset: 0 }}
            />
          ) : null}

          <View
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              justifyContent: 'space-around',
              paddingHorizontal: 6,
              paddingVertical: 7,
              backgroundColor:
                Platform.OS === 'web'
                  ? 'transparent'
                  : isDark
                    ? 'rgba(16, 18, 23, 0.72)'
                    : 'rgba(255, 255, 255, 0.78)',
            }}
          >
            {state.routes.map((route, index) => {
              const cfg = TAB_CONFIG[route.name];
              if (!cfg) return null;
              const isFocused = state.index === index;
              const Icon = cfg.icon;

              const onPress = () => {
                if (isFocused) return;
                void Haptics.selectionAsync();
                if (navigateToTab) {
                  navigateToTab(route.key);
                  return;
                }
                if (navigation) {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!event.defaultPrevented) {
                    navigation.navigate(route.name);
                  }
                }
              };

              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isFocused }}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 6,
                    borderRadius: 20,
                    backgroundColor: isFocused
                      ? isDark
                        ? 'rgba(212, 175, 106, 0.16)'
                        : 'rgba(154, 116, 50, 0.13)'
                      : 'transparent',
                  }}
                >
                  <Icon
                    size={20}
                    color={isFocused ? accent : muted}
                    strokeWidth={isFocused ? 2.2 : 1.75}
                  />
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                    className={isFocused ? 'font-vazir-semibold' : 'font-vazir'}
                    style={{
                      color: isFocused ? accent : muted,
                      fontSize: 11,
                      marginTop: 3,
                    }}
                  >
                    {cfg.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}
