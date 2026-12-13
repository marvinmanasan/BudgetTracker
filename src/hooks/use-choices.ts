import { getChoices } from '../storage/choices';
import type { ChoiceKind, CustomChoice } from '../lib/choices';
import { createSharedFamily } from './shared-data';

// Custom categories and income sources, one shared copy per kind ('expense' / 'income').
export const choicesResource = createSharedFamily<CustomChoice[]>(kind => getChoices(kind as ChoiceKind), 'Could not read your choices.');
