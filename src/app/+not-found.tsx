import { Text, View } from 'react-native';
import { useUI } from '@/components/bulsa-form';
import { BulsaButton } from '@/components/bulsa-button';
import { BulsaScreen } from '@/components/bulsa-screen';
import { ScreenTop } from '@/components/screen-top';
import { useSafeRouter } from '@/hooks/use-safe-router';

// An old or mistyped link into the app lands here instead of on the router's developer page.
export default function NotFoundScreen() {
  const router = useSafeRouter();
  const ui = useUI();
  return <BulsaScreen header={<ScreenTop title="Page Not Found" />}>
    <View style={ui.card}>
      <Text style={ui.body}>This link does not open anything in Bulsa. Your records are not affected.</Text>
      <BulsaButton title="Go to Overview" onPress={() => router.replace('/')} />
    </View>
  </BulsaScreen>;
}
