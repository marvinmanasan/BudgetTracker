import { ActivityCompare } from '../components/activity-compare';
import { ReadState, RefreshError } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { ScreenTop } from '../components/screen-top';
import { useLedger } from '../hooks/use-ledger';

// This month beside an earlier one, opened from Activity's Summary.
export default function CompareMonths() {
  const { data, loading, error, staleError, reload } = useLedger();
  return <BulsaScreen header={<ScreenTop title="Compare months" />}>
    <RefreshError error={staleError} retry={() => void reload()} />
    {error || !data ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <ActivityCompare data={data} />}
  </BulsaScreen>;
}
