import type { ReactNode } from 'react';

// Other platforms retain the existing typed date entry. A custom trigger still shows (it does nothing here).
export function BudgetCalendar({ renderTrigger }: {
  label: string; value: string; onChange: (value: string) => void; disabled: boolean; renderTrigger?: (open: () => void) => ReactNode;
}) {
  return renderTrigger ? <>{renderTrigger(() => {})}</> : null;
}
