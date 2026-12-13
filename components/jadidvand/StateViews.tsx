import { BlurView } from 'expo-blur';
import { AlertCircle, Inbox, RefreshCw, X } from 'lucide-react-native';
import { Image, Modal, Platform, Pressable, Text, View } from 'react-native';
import { Button, Skeleton, useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';

const SKELETON_KEYS = ['sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5', 'sk-6', 'sk-7', 'sk-8'];

export function LoadingSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <View style={{ gap: 12 }}>
      {SKELETON_KEYS.slice(0, count).map((key) => (
        <GlassCard key={key} rounded={20} contentClassName="p-3">
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
            <Skeleton className="h-14 w-14 rounded-2xl" />
            <View style={{ flex: 1, alignItems: 'flex-end', gap: 8 }}>
              <Skeleton className="h-4 w-3/4 rounded-lg" />
              <Skeleton className="h-3 w-1/3 rounded-lg" />
            </View>
          </View>
        </GlassCard>
      ))}
    </View>
  );
}

export function ErrorStateView({ message, onRetry }: { message?: string; onRetry: () => void }) {
  const [foreground, muted, danger] = useThemeColor(['foreground', 'muted', 'danger']);

  return (
    <GlassCard rounded={24} contentClassName="p-6 items-center">
      <AlertCircle size={36} color={danger} strokeWidth={1.8} />
      <Text
        className="font-vazir-semibold"
        style={{
          color: foreground,
          fontSize: 15,
          textAlign: 'center',
          marginTop: 12,
        }}
      >
        خطا در دریافت اطلاعات
      </Text>
      <Text
        className="font-vazir"
        style={{
          color: muted,
          fontSize: 13,
          textAlign: 'center',
          marginTop: 6,
          lineHeight: 22,
        }}
      >
        {message || 'ارتباط با پایگاه جدیدوند برقرار نشد. لطفاً اینترنت خود را بررسی کنید.'}
      </Text>
      <Button onPress={onRetry} className="mt-4" size="sm">
        <RefreshCw size={15} color="#121214" strokeWidth={2} />
        <Button.Label className="font-vazir-semibold">تلاش مجدد</Button.Label>
      </Button>
    </GlassCard>
  );
}

export function EmptyStateView({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const [muted, foreground] = useThemeColor(['muted', 'foreground']);

  return (
    <GlassCard rounded={24} contentClassName="p-7 items-center">
      <Inbox size={34} color={muted} strokeWidth={1.6} />
      <Text
        className="font-vazir-medium"
        style={{
          color: foreground,
          fontSize: 14,
          textAlign: 'center',
          marginTop: 12,
          lineHeight: 22,
        }}
      >
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Button onPress={onAction} variant="secondary" size="sm" className="mt-4">
          <Button.Label className="font-vazir-medium">{actionLabel}</Button.Label>
        </Button>
      ) : null}
    </GlassCard>
  );
}

export function PosterModal({
  visible,
  image,
  title,
  onClose,
}: {
  visible: boolean;
  image: string | null;
  title?: string;
  onClose: () => void;
}) {
  const { theme } = useUniwind();

  if (!image) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.86)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}
      >
        {Platform.OS !== 'web' ? (
          <BlurView
            intensity={35}
            tint={theme === 'dark' ? 'dark' : 'light'}
            style={{ position: 'absolute', inset: 0 }}
          />
        ) : null}

        <Pressable
          onPress={onClose}
          hitSlop={12}
          style={{
            position: 'absolute',
            top: 52,
            right: 20,
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: 'rgba(255,255,255,0.14)',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
          }}
        >
          <X size={22} color="#FFFFFF" strokeWidth={2} />
        </Pressable>

        <Image
          source={{ uri: image }}
          style={{
            width: '100%',
            maxWidth: 460,
            height: '72%',
            borderRadius: 20,
          }}
          resizeMode="contain"
        />

        {title ? (
          <Text
            className="font-vazir-semibold"
            style={{
              color: '#FFFFFF',
              fontSize: 15,
              textAlign: 'center',
              marginTop: 14,
            }}
          >
            {title}
          </Text>
        ) : null}
      </View>
    </Modal>
  );
}
