# Security

## What Bulsa protects

Bulsa stores personal financial records: balances, spending, income and savings.

- Records stay on the phone in SQLite. Bulsa has no server, no account, no analytics and no bank connection.
- Backup files are plain, unencrypted JSON. Anyone with the file can read it. Keep backups private.
- Restore checks the file against a strict list of tables and columns, shows a review, needs typed `RESTORE`, and saves a safety copy first. A failed restore changes nothing.
- After a restore, Bulsa keeps the newest 3 safety copies in its private storage and deletes older ones.
- App Lock is optional. It uses the phone's own fingerprint, face or PIN check, so Bulsa stores no password. While it is on, the recent-apps preview is blank and screenshots are blocked. It does not encrypt the records. If the phone's screen lock is removed, Bulsa opens without asking.
- Android's own cloud backup and device transfer are turned off from version 2.2.0 (`allowBackup` is false). In 2.1.5 and earlier, Android can copy app data to the phone owner's Google account if phone backup is on.
- Uninstalling the app or clearing its data deletes all records. Bulsa has no cloud recovery, so save a backup file first.

## For contributors

- Never commit signing keys, keystores, `.env` files or real backup files. `.gitignore` blocks the usual names.
- Android signing credentials live in EAS and in this repository's encrypted GitHub Actions secrets, never in its files.
- Do not add network calls, tracking or third-party SDKs that send data off the phone.
- Treat any imported file as untrusted. Validate before writing.

## Report a problem

Please report security issues privately. Do not open a public issue.

Use GitHub's private reporting: open the repo's **Security** tab and choose **Report a vulnerability**. Include what you found, how to reproduce it, and the app version.

## Supported versions

Only the latest release gets fixes.
