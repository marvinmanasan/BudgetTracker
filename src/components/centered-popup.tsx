import { withInteractionSound } from '../services/feedback';
import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { POPUP_SHADOW, ring } from '../constants/raised';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { POPUP_MAX_WIDTH, POPUP_PADDING } from '../lib/responsive';
import { BackButton } from './bulsa-form';

// plain: the redesign's review style - white card, no Back row (the footer's Keep Editing closes it;
// Android Back and onRequestClose still close it).
export function CenteredPopup({ children, onClose, busy = false, stepKey = 'content', dismissOnBackdropPress = false, footer, plain = false }: PropsWithChildren<{ onClose: () => void; busy?: boolean; stepKey?: string; footer?: ReactNode; dismissOnBackdropPress?: boolean; plain?: boolean }>) {
  const { colors: C } = useBulsaLook();
  const { screenPadding } = useResponsive();
  const reducedMotion = useReducedMotion();
  const close = () => { if (!busy) onClose(); };
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={busy ? close : withInteractionSound(close, 'close')} presentationStyle="overFullScreen">
    <SafeAreaView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.48)' }}>
      {dismissOnBackdropPress && <Pressable accessible={false} importantForAccessibility="no" disabled={busy} onPress={withInteractionSound(close, 'close')} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />}
      <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: screenPadding }}>
        <View accessibilityViewIsModal style={{ width: '100%', maxWidth: POPUP_MAX_WIDTH, maxHeight: '90%', borderRadius: 24, backgroundColor: plain ? C.surface : C.background, boxShadow: `${ring(C)}, ${POPUP_SHADOW}`, overflow: 'hidden' }}>
          {!plain && <View style={{ paddingHorizontal: 20, paddingTop: 8 }}><BackButton disabled={busy} onPress={close} /></View>}
          <ScrollView key={stepKey} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator contentContainerStyle={{ padding: POPUP_PADDING, paddingTop: plain ? POPUP_PADDING : 2, gap: 16 }}>
            {children}
          </ScrollView>
          {!!footer && <View style={{ paddingVertical: 16, paddingHorizontal: 20, gap: 12, borderTopWidth: 1, borderColor: C.track }}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
