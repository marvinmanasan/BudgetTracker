import { ReadState } from '../components/bulsa-form';
import { ScreenTop } from '../components/screen-top';
import { BulsaScreen } from '../components/bulsa-screen';
import { PaydayForm } from '../components/payday-form';
import { paydayResource } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';

export default function PaydaySetup() {
  const { data, loaded, loading, error, reload } = useSharedResource(paydayResource);
  // Once loaded, the form stays mounted, so a quiet refresh never loses what was typed.
  return loaded ? <PaydayForm initial={data} />
    : <BulsaScreen header={<ScreenTop title="Payday" />}><ReadState loading={loading} error={error} retry={() => void reload()} /></BulsaScreen>;
}
