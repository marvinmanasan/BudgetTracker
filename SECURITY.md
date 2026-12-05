# Security

## What Bulsa protects

Bulsa stores personal financial records: balances, spending, income and savings.

- Records stay on the phone in SQLite. Bulsa has no server, no account, no analytics and no bank connection.
- Backup files are plain, unencrypted JSON. Anyone with the file can read it. Keep backups private.
- Restore checks the file against a strict list of tables and columns, shows a review, needs typed `RESTORE`, and saves a safety copy first. A failed restore changes nothing.
- Uninstalling the app or clearing its data deletes all records. There is no cloud recovery.

## For contributors

- Never commit signing keys, keystores, `.env` files or real backup files. `.gitignore` blocks the usual names.
- Android signing credentials live in EAS, not in this repo.
- Do not add network calls, tracking or third-party SDKs that send data off the phone.
- Treat any imported file as untrusted. Validate before writing.

## Report a problem

Please report security issues privately. Do not open a public issue.

Use GitHub's private reporting: open the repo's **Security** tab and choose **Report a vulnerability**. Include what you found, how to reproduce it, and the app version.

## Supported versions

Only the latest release gets fixes.
