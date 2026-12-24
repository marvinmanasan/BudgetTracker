// The in-app privacy policy. Keep PRIVACY.md the same: checks/privacy.cjs compares them.
export const PRIVACY_DATE = 'December 24, 2026';
export const PRIVACY_CONTACT = 'https://github.com/marvinmanasan/BudgetTracker/issues';
export const PRIVACY_SECTIONS = [
  { title: 'In Short', text: 'Bulsa is an offline budget tracker. The developer does not collect, receive, sell or share your data. There is no account, no ads and no analytics.' },
  { title: 'What Bulsa Stores', text: 'Bulsa stores what you type: wallets, balances, income, expenses, transfers, notes, categories, spending limits and savings goals. It also stores your settings, including an optional display name. All of it stays on your phone.' },
  { title: 'When Data Leaves Your Phone', text: 'Your records leave only when you save or share a backup file. You choose where it goes, and that app or service has its own privacy policy. Backup files are not encrypted, so anyone with the file can read it. Send Feedback opens a public GitHub page in your browser with the app version filled in. Nothing is posted until you post it there.' },
  { title: 'Permissions', text: 'Bulsa uses vibration and audio settings for feedback. The internet permission comes from the framework Bulsa is built with. Bulsa does not send your records over the internet. If you turn on App Lock, your phone checks your fingerprint, face or PIN. Bulsa only learns whether the check passed. Bulsa does not ask for your location, contacts, camera or microphone. It reads a file only when you choose a backup to restore.' },
  { title: 'Security', text: 'Records are kept in the app’s private storage, which Android protects from other apps. Android’s automatic cloud backup is turned off for Bulsa.' },
  { title: 'Keeping and Deleting Data', text: 'Records stay until you delete them. Before a restore, Bulsa saves a safety copy of your current records in the app’s private storage. After a restore, it keeps the newest three copies and deletes older ones. You can delete single records, use Reset Selected Data in Settings, clear the app’s data, or uninstall Bulsa. Delete backup files yourself from the places where you saved them.' },
  { title: 'Changes', text: 'If this policy changes, the new version and its date appear in the app and on the project page.' },
] as const;
