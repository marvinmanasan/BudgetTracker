import { memo, type ReactNode } from 'react';
import { View } from 'react-native';
import { usePocketLook } from '../hooks/use-pocket-look';
import { useResponsive } from '../hooks/use-responsive';
import { Pocket } from './pocket';

/** The pocket only as a picture, on the lock and at the first start. It never shows an amount, and screen readers skip it. */
export const PocketPicture = memo(function PocketPicture({ height, children }: { /** Of the face, below the bills. */ height: number; children?: ReactNode }) {
  const look = usePocketLook(), { contentWidth } = useResponsive();
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Pocket look={look} width={contentWidth} minHeight={height} hidden={false}>{children}</Pocket>
  </View>;
});
