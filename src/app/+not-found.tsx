import { Text, View } from 'react-native';
import { BackButton, useUI } from '@/components/bulsa-form';
import { BulsaButton } from '@/components/bulsa-button';
import { BulsaScreen } from '@/components/bulsa-screen';
import { useSafeRouter } from '@/hooks/use-safe-router';

// An old or mistyped link into the app lands here instead of on the router's developer page.
export default function NotFoundScreen() {
  const router = useSafeRouter();
  const ui = useUI();
  return <BulsaScreen header={<BackButton />}>
    <Text accessibilityRole="header" style={ui.title}>Page Not Found</Text>
    <View style={[ui.card, { padding: 16, gap: 16 }]}>
      <Text style={ui.body}>This link does not open anything in Bulsa. Your records are not affected.</Text>
      <BulsaButton title="Go to Overview" onPress={() => router.replace('/')} />
    </View>
  </BulsaScreen>;
}
