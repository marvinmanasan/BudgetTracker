import { View } from 'react-native';
import BulsaTabs from '../../components/bulsa-tabs';
import { QuickAddMessage } from '../../components/quick-add-message';

export default function TabsLayout() {
  return <View style={{ flex: 1 }}>
    <BulsaTabs />
    <QuickAddMessage />
  </View>;
}
