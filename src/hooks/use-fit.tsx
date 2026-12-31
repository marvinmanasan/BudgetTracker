import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Keyboard, PixelRatio, Platform, useWindowDimensions, View, type LayoutRectangle, type ViewProps } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaFrame, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import { fitBox, fitScale, readableText, wholePixels } from '../lib/fit';
import type { AppSize } from '../lib/fit';

// The whole app is laid out on a screen of window / scale and drawn at that scale (see lib/fit). Inside,
// sizes, onLayout and scrolling are in that larger or smaller space. Only what comes from the phone itself
// must be divided by the scale: the window, its insets, the keyboard, and pageX, pageY and measureInWindow.

const Scale = createContext(1);
export const useFitScale = () => useContext(Scale);

/** The window in the space of the app. useWindowDimensions can keep the old width when the window changes while Bulsa is open. */
export function useWindow() {
  const { width, height } = useSafeAreaFrame(), { fontScale } = useWindowDimensions(), scale = useFitScale();
  return { width: width / scale, height: height / scale, fontScale };
}

/** The size for a text smaller than 14, so it is never drawn under 12. */
export function useReadable() { const scale = useFitScale(); return (fontSize: number) => ({ fontSize: readableText(fontSize, scale) }); }

/** Draws its children at the app's scale. The root has one, and so does every Modal, because that is a window of its own. */
export function FitView({ children }: PropsWithChildren) {
  const scale = useFitScale();
  // The View is always there: without it, a change of size would start every screen again.
  return <View style={fitBox(scale)}>{children}</View>;
}

export function FitRoot({ size, children }: PropsWithChildren<{ size?: AppSize }>) {
  const { width } = useSafeAreaFrame(), { fontScale } = useWindowDimensions(), { top, right, bottom, left } = useSafeAreaInsets();
  const scale = wholePixels(fitScale(width, fontScale, size), width, PixelRatio.get());
  const insets = useMemo(() => ({ top: top / scale, right: right / scale, bottom: bottom / scale, left: left / scale }), [top, right, bottom, left, scale]);
  return <Scale.Provider value={scale}><SafeAreaInsetsContext.Provider value={insets}><FitView>{children}</FitView></SafeAreaInsetsContext.Provider></Scale.Provider>;
}

const ALL: readonly Edge[] = ['top', 'right', 'bottom', 'left'];
/** SafeAreaView of the library measures by itself and does not know the scale. style must have no padding of its own. */
export function SafeArea({ edges = ALL, style, children, ...props }: ViewProps & { edges?: readonly Edge[] }) {
  const insets = useSafeAreaInsets();
  const room = (edge: Edge) => edges.includes(edge) ? insets[edge] : 0;
  return <View {...props} style={[{ flex: 1 }, style, { paddingTop: room('top'), paddingRight: room('right'), paddingBottom: room('bottom'), paddingLeft: room('left') }]}>{children}</View>;
}

/** Keeps its children above the keyboard, like KeyboardAvoidingView, in the space of the app. offset: what lies above it in the window. */
export function KeyboardRoom({ offset = 0, style, onLayout, ...props }: ViewProps & { offset?: number }) {
  const scale = useFitScale(), [top, setTop] = useState<number | null>(null), [frame, setFrame] = useState<LayoutRectangle | null>(null);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow', event => setTop(event.endCoordinates.screenY));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setTop(null));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const covered = top !== null && frame ? Math.max(0, frame.y + frame.height + offset - top / scale) : 0;
  const measured = useRef(onLayout);
  useEffect(() => { measured.current = onLayout; }, [onLayout]);
  return <View {...props} onLayout={event => { setFrame(event.nativeEvent.layout); measured.current?.(event); }} style={[style, { paddingBottom: covered }]} />;
}
