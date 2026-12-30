# Security

**Please do not report a security problem in a public issue.** Open the repository's **Security** tab and choose **Report a vulnerability**. Include the steps to reproduce it and what an attacker could do.

Only the latest version on `main` gets fixes.

## What we protect

- The GitHub token is kept in an encrypted, HTTP-only cookie. It is never sent to browser code, logged or saved in the database.
- Sign-in requests no scopes, so the token can read public information only.
- Text from GitHub is always shown as plain text.

A way around any of these is a security problem, and we want to know.
