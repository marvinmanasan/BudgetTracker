import { Text } from 'react-native';
import { ActivityCompare } from '../components/activity-compare';
import { BackButton, ReadState, RefreshError, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { useLedger } from '../hooks/use-ledger';

// This month beside an earlier one, opened from Activity's Summary.
export default function CompareMonths() {
  const ui = useUI(), { data, loading, error, staleError, reload } = useLedger();
  return <BulsaScreen header={<BackButton />}>
    <Text accessibilityRole="header" style={ui.title}>Compare months</Text>
    <RefreshError error={staleError} retry={() => void reload()} />
    {error || !data ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <ActivityCompare data={data} />}
  </BulsaScreen>;
}
