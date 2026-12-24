import Constants from 'expo-constants';

export const APP_VERSION = Constants.expoConfig?.version ?? '';

// A new GitHub issue with the version filled in. Issues are public, so the text says what to leave out.
export function feedbackUrl() {
  const body = `What happened, or what would you like?\n\n\nBulsa ${APP_VERSION}\nThis page is public. Do not include balances, names or other private details.`;
  return `https://github.com/marvinmanasan/BudgetTracker/issues/new?body=${encodeURIComponent(body)}`;
}
