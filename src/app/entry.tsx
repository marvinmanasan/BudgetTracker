import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { EntryForm } from '../components/entry-form';
import { choicesResource } from '../hooks/use-choices';
import { PRESET_CHOICES } from '../lib/choices';
import { entryStart, type EntryParams } from '../lib/entry-params';

/** Optional link values: type, amount (centavos), category, note, date (YYYY-MM-DD). They only fill the form in. */
export default function Entry() {
  const params = useLocalSearchParams() as EntryParams;
  // Read once: the form is the person's from then on.
  const [start] = useState(() => {
    const kind = params.type === 'income' ? 'income' : 'expense';
    const custom = choicesResource(kind).get().data;
    return entryStart(params, custom && [...PRESET_CHOICES[kind], ...custom.map(choice => choice.name)]);
  });
  return <EntryForm start={start} />;
}
