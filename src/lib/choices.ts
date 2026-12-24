export type ChoiceKind = 'expense' | 'income';
// icon: an emoji or an earlier ready-made icon's id (see isCategoryIcon), or null/undefined for the tag icon.
// previousNames: JSON list of names this choice had before a rename, or null.
export type CustomChoice = { id: string; kind: ChoiceKind; name: string; icon?: string | null; previousNames?: string | null };

export const PRESET_CHOICES: Record<ChoiceKind, readonly string[]> = {
  expense: ['Food', 'Transport', 'Bills', 'Shopping', 'School', 'Other'],
  income: ['Salary', 'Allowance', 'Freelance', 'Business', 'Gift', 'Other'],
};

export function choiceKey(name: string): string {
  return name.trim().normalize('NFC').toLowerCase();
}

/** True for the stored form of previousNames: a JSON list of different, nonblank names. */
export function isPreviousNames(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const names: unknown = JSON.parse(value);
    return Array.isArray(names) && names.length > 0 && names.every(name => typeof name === 'string' && !!name.trim()) && new Set(names).size === names.length;
  } catch { return false; }
}

export function previousNames(choice: { previousNames?: string | null }): string[] {
  return isPreviousNames(choice.previousNames) ? JSON.parse(choice.previousNames) : [];
}

/** Earlier name → current name. Records keep the name they were saved with; limits follow the rename. */
export function categoryRenames(choices: readonly CustomChoice[]): ReadonlyMap<string, string> {
  return new Map(choices.flatMap(choice => previousNames(choice).map(name => [name, choice.name] as const)));
}

/** The category whose limit a record counts toward. A limit saved under the record's own name wins. */
export function limitCategory(category: string, limited: { has: (name: string) => boolean }, renames?: ReadonlyMap<string, string>): string {
  return limited.has(category) ? category : renames?.get(category) ?? category;
}

export function validateChoice(kind: ChoiceKind, name: string): string {
  if (kind !== 'expense' && kind !== 'income') throw new Error('Choose expense or income.');
  if (typeof name !== 'string' || !name.trim() || name.length > 80) throw new Error('Enter a name with 1 to 80 characters.');
  const key = choiceKey(name);
  if (kind === 'expense' && key.replace(/\s+/g, ' ') === 'everything else') throw new Error('Everything Else is reserved for the automatic budget category. Choose another name.');
  if (PRESET_CHOICES[kind].some(preset => choiceKey(preset) === key)) throw new Error('That choice already exists.');
  return key;
}
