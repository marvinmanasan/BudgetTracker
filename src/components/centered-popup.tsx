import { withInteractionSound } from '../services/feedback';
import { useEffect, type PropsWithChildren, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, type ViewProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '../constants/motion';
import { floatShadow } from '../constants/raised';
import { SHAPE } from '../constants/shape';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { POPUP_MAX_WIDTH, POPUP_PADDING } from '../lib/responsive';
import { BackButton } from './bulsa-form';

const RISE = 320;
/** Brings the sheet up while the page behind it goes dim. With Reduce Motion it is simply there. */
function Rise({ still, style, ...props }: ViewProps & { still: boolean }) {
  const down = useSharedValue(still ? 0 : RISE);
  useEffect(() => { down.set(withTiming(0, Motion.message.move)); }, [down]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() }] }));
  return <Animated.View {...props} style={[style, move]} />;
}

/** The sheet reaches the edge of the phone; what is in it stays above the phone's own buttons. */
function BottomRoom() { return <View style={{ height: useSafeAreaInsets().bottom }} />; }

// A sheet that comes up from the bottom. It keeps its old name, because the whole app uses it.
// plain: the redesign's review style - no Back row (the footer's Keep Editing closes it;
// Android Back and onRequestClose still close it).
export function CenteredPopup({ children, onClose, busy = false, stepKey = 'content', dismissOnBackdropPress = false, footer, plain = false }: PropsWithChildren<{ onClose: () => void; busy?: boolean; stepKey?: string; footer?: ReactNode; dismissOnBackdropPress?: boolean; plain?: boolean }>) {
  const { colors: C } = useBulsaLook();
  const reducedMotion = useReducedMotion();
  const close = () => { if (!busy) onClose(); };
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={busy ? close : withInteractionSound(close, 'close')} presentationStyle="overFullScreen">
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.48)' }}>
      {dismissOnBackdropPress && <Pressable accessible={false} importantForAccessibility="no" disabled={busy} onPress={withInteractionSound(close, 'close')} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />}
      <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: 0 }}>
        <Rise still={!!reducedMotion} accessibilityViewIsModal style={{ width: '100%', maxWidth: POPUP_MAX_WIDTH, maxHeight: '92%', borderTopLeftRadius: SHAPE.sheet, borderTopRightRadius: SHAPE.sheet, backgroundColor: C.surface, boxShadow: floatShadow(C), overflow: 'hidden' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, marginTop: 10, marginBottom: 9, borderRadius: 3, backgroundColor: C.track }} />
          {!plain && <View style={{ paddingHorizontal: 20 }}><BackButton disabled={busy} onPress={close} /></View>}
          <ScrollView key={stepKey} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator contentContainerStyle={{ padding: POPUP_PADDING, paddingTop: plain ? 7 : 2, gap: 16 }}>
            {children}
          </ScrollView>
          {!!footer && <View style={{ paddingBottom: 20, paddingHorizontal: 20, gap: 10 }}>{footer}</View>}
          <BottomRoom />
        </Rise>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
