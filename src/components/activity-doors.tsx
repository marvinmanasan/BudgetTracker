import { memo, useMemo } from 'react';
import { noSpendResource } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSavings } from '../hooks/use-savings';
import { useThreadIndex } from '../hooks/use-thread';
import { wrapMonths } from '../lib/month-wrap';
import { recordedText, wrapLine } from '../lib/overview';
import type { Ledger } from '../types/wallet';
import { ManageCard, ManageRow } from './manage-row';
import { DailyIcons } from './overview-parts';

// Both look back at the records, so they stand under the month's spending. Each row reads its own, so one that changes redraws alone.

const ThreadRow = memo(function ThreadRow() {
  const router = useSafeRouter(), today = useCurrentDate(), index = useThreadIndex();
  return <ManageRow icon={{ ...DailyIcons.thread, hue: 'red' }} title="Your thread" value={index ? recordedText(index, today) : ''} onPress={() => router.push('/thread')} />;
});

const WrapRow = memo(function WrapRow({ data }: { data: Ledger }) {
  const router = useSafeRouter(), today = useCurrentDate(), { lastWrapOpened } = useBulsaTheme().preferences;
  const contributions = useSavings().data?.contributions, { data: noSpendDays } = useSharedResource(noSpendResource);
  const months = useMemo(() => wrapMonths({ data, contributions: contributions ?? [], noSpendDays: noSpendDays ?? [], today }), [data, contributions, noSpendDays, today]);
  const { title, status } = wrapLine(months, today, lastWrapOpened ?? null);
  return <ManageRow icon={{ ...DailyIcons.wrap, hue: 'gold' }} title={title} value={status} onPress={() => router.push('/month-wrap')} />;
});

export const ActivityDoors = memo(function ActivityDoors({ data }: { data: Ledger }) {
  return <ManageCard><ThreadRow /><WrapRow data={data} /></ManageCard>;
});
