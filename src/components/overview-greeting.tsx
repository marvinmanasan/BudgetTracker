import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { displayText, liftHeading } from '../constants/type';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';

export const Greeting = memo(function Greeting({ name }: { name: string }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <View>
    {/* Large text needs a taller line, or Android cuts off g, p and y. */}
    <Text accessibilityRole="header" style={[{ color: C.text }, displayText(C, 28, fontScale > 1.3 ? 40 : 34), liftHeading(C)]}>{name ? `Hello, ${name}.` : 'Welcome to Bulsa'}</Text>
    <Text style={[styles.motto, { color: C.muted }]}>A little room for what matters.</Text>
  </View>;
});

const styles = StyleSheet.create({ motto: { fontSize: 14, lineHeight: 20 } });
