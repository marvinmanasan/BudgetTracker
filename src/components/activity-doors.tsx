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
import { DoorRow, ManageCard } from './manage-row';
import { Icons } from './bulsa-ui';
import { DailyIcons } from './overview-parts';

// All look back at the records, so they stand at the end of Activity's Summary. Each row reads its own, so one that changes redraws alone.

const CompareRow = memo(function CompareRow() {
  const router = useSafeRouter(), text = 'This month beside an earlier one';
  return <DoorRow icon={{ ...Icons.calendar, hue: 'blue' }} title="Compare months" text={text} spoken={`Compare months. ${text}`} onPress={() => router.push('/compare-months')} />;
});

const ThreadRow = memo(function ThreadRow() {
  const router = useSafeRouter(), today = useCurrentDate(), index = useThreadIndex(), text = index ? recordedText(index, today) : '';
  return <DoorRow icon={{ ...DailyIcons.thread, hue: 'red' }} title="Your thread" text={text} spoken={`Your thread. ${text}`} onPress={() => router.push('/thread')} />;
});

const WrapRow = memo(function WrapRow({ data }: { data: Ledger }) {
  const router = useSafeRouter(), today = useCurrentDate(), { lastWrapOpened } = useBulsaTheme().preferences;
  const contributions = useSavings().data?.contributions, { data: noSpendDays } = useSharedResource(noSpendResource);
  const months = useMemo(() => wrapMonths({ data, contributions: contributions ?? [], noSpendDays: noSpendDays ?? [], today }), [data, contributions, noSpendDays, today]);
  const { title, status } = wrapLine(months, today, lastWrapOpened ?? null);
  return <DoorRow icon={{ ...DailyIcons.wrap, hue: 'gold' }} title={title} text={status} spoken={`${title}. ${status}`} onPress={() => router.push('/month-wrap')} />;
});

export const ActivityDoors = memo(function ActivityDoors({ data }: { data: Ledger }) {
  return <ManageCard><CompareRow /><ThreadRow /><WrapRow data={data} /></ManageCard>;
});
