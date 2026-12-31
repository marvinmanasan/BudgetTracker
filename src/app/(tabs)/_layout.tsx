import { View } from 'react-native';
import BulsaTabs from '../../components/bulsa-tabs';
import { QuickAddMessage } from '../../components/quick-add-message';
import { InTabs } from '../../hooks/use-tab-bar-space';

export default function TabsLayout() {
  return <View style={{ flex: 1 }}>
    <InTabs value={true}><BulsaTabs /></InTabs>
    <QuickAddMessage />
  </View>;
}
