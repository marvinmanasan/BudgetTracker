/** The form a link of the app icon's menu asks for ("budgettracker://entry?type=income"), or null for any other link. */
export function shortcutType(link: string): 'expense' | 'income' | null {
  const found = /^(?:[a-z]+:\/\/)?\/?entry\?type=(expense|income)$/.exec(link);
  return found ? found[1] as 'expense' | 'income' : null;
}
