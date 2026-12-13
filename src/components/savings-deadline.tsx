import { Text } from 'react-native';
import { useUI } from './bulsa-form';
import { readableDateRange } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';

/** "Target Mar 1, 2027", or the goal's state on that date. */
export function SavingsDeadline({ deadline, remaining }: { deadline?: string | null; remaining: number }) {
  const ui = useUI();
  const today = useCurrentDate();
  if (!deadline) return null;
  let date = deadline;
  try { date = readableDateRange(deadline, deadline).replace(/^(January|February|March|April|June|July|August|September|October|November|December)\b/, name => name.slice(0, 3)); } catch { /* an unreadable date shows as stored */ }
  const text = remaining <= 0 ? `Goal reached · ${date}` : deadline < today ? `Target date passed · ${date}` : deadline === today ? `Target date today · ${date}` : `Target ${date}`;
  return <Text style={[ui.caption, { flexShrink: 1 }]}>{text}</Text>;
}
