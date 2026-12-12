import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@carevisit/shared';
import { useStrings } from '../i18n/use-strings';
import { COLUMN, GUTTER } from '../lib/layout';

interface BottomSheetProps {
  /** Runs on a tap outside the panel and on Android's back button. */
  onClose: () => void;
  children: ReactNode;
  /** Buttons that stay in view below the content. */
  footer?: ReactNode;
  /** Scrolls down when the content grows, so something new at the end is seen. */
  showEnd?: boolean;
  /** Fills the panel with the brand colour. Only for the recorder. */
  brand?: boolean;
}

/** A panel that slides up from the bottom when it is first shown. */
export function BottomSheet({
  onClose,
  children,
  footer,
  showEnd = false,
  brand = false,
}: BottomSheetProps) {
  const words = useStrings();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [rise] = useState(() => new Animated.Value(0));
  // Until the panel is up, a tap outside is the second half of a double tap on the button.
  const [isUp, setIsUp] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((calm) => {
      Animated.timing(rise, {
        toValue: 1,
        duration: calm ? 0 : 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start(() => {
        setIsUp(true);
      });
    });
  }, [rise]);

  // The panel can still be growing when the new content arrives, so both are followed.
  const keepEnd = () => {
    if (showEnd) scroll.current?.scrollToEnd();
  };

  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [600, 0] });
  return (
    <Modal transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.page}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: rise }]}>
          <Pressable
            role="button"
            accessibilityLabel={words.close}
            disabled={!isUp}
            onPress={onClose}
            style={{ flex: 1 }}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[styles.panel, brand && styles.brand, { transform: [{ translateY }] }]}
        >
          <ScrollView
            ref={scroll}
            onContentSizeChange={keepEnd}
            onLayout={keepEnd}
            style={styles.scroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + 22 }]}>{footer}</View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'flex-end' },
  dim: { backgroundColor: 'rgba(25, 25, 34, 0.45)' },
  panel: {
    width: '100%',
    maxWidth: COLUMN,
    maxHeight: '94%',
    flexShrink: 1,
    alignSelf: 'center',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
    backgroundColor: colors.white,
  },
  brand: { backgroundColor: colors.brand },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: GUTTER, paddingTop: 30, paddingBottom: 8 },
  footer: { paddingHorizontal: GUTTER, paddingTop: 10, gap: 4 },
});
