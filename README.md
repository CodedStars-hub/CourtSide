# Courtside

**Know when the ball is in your court.**

Courtside tracks your open source contributions: every pull request and issue on GitHub, where it stands, and what to do next. GitHub notifications say that something happened. Courtside says whether you have to act.

- **Home:** what needs your action, recent updates, and your merged pull requests.
- **Contributions:** each one is a tall card with its path from opened to merged, the next step, and one button to the exact place on GitHub. Four stages: Needs your action, Assigned not started, Waiting for others, and Merged or closed. Tabs for open, merged and closed PRs and for issues. Filter by project, next step, review, your part, problems, label and more.
- **Merged PRs:** your merged pull requests by month and project, with a summary to copy for your resume.
- **Open source and my projects:** your own repos, and ones where you are a collaborator, are counted apart. You can change that for any project, and give each one a color.
- **Programs:** your points in programs such as Social Winter of Code (SWoC), as an estimate, and what is missing.

It is read only: it never posts, comments or changes anything on GitHub. It uses fixed rules, not AI, so the same data always gives the same answer.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/CodedStars-hub/CourtSide.git
cd CourtSide
npm install
npm run dev
```

Open <http://localhost:3000/demo>. The demo uses made-up data and needs no setup.

## Sign in with GitHub

To see your own work, connect a GitHub OAuth App. This takes about two minutes.

1. Open <https://github.com/settings/developers> and choose **New OAuth App**.
2. Fill in:
   - **Application name:** Courtside local
   - **Homepage URL:** `http://localhost:3000`
   - **Redirect URI** (or Authorization callback URL): `http://localhost:3000/api/auth/callback`
   - **Expire user access tokens:** leave this off. Courtside does not renew expired tokens yet
3. Choose **Register application**, then **Generate a new client secret**.
4. Copy the example settings, then fill in the client ID and secret:

   ```bash
   cp .env.example .env.local
   openssl rand -base64 32   # paste the result as SESSION_SECRET
   ```

5. Restart `npm run dev` and choose **Sign in with GitHub**.

GitHub's permission page should ask for public information only. Courtside requests no scopes.

## Settings

| Name                                       | Needed     | What it does                                            |
| ------------------------------------------ | ---------- | ------------------------------------------------------- |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | To sign in | From your GitHub OAuth App                              |
| `SESSION_SECRET`                           | To sign in | Encrypts the session cookie. At least 32 characters     |
| `APP_URL`                                  | To sign in | Where the app runs, such as `http://localhost:3000`     |
| `DATABASE_URL`                             | No         | Postgres. Without it, your choices stay in your browser |

To save preferences in a database, set `DATABASE_URL` and run `npm run db:migrate`.

## How it works

1. **Read:** `src/lib/github` fetches your items and converts them to our own types. `/api/work` sends them to the browser as a stream, so you can see the count grow.
2. **Save:** `src/lib/sync` keeps them in your browser. The app opens at once, and later syncs read only what can have changed. The server keeps no copy, and signing out deletes yours.
3. **Decide:** `src/lib/rules` checks each item against 15 small rules, in priority order, and `src/lib/stages` puts it in one of the four stages. These are pure functions, and the current time is an input.
4. **Show:** every screen and count uses that one result. When you act on GitHub and come back, the card moves on.

If a card is wrong, please [tell us](docs/report-a-wrong-card.md). Every wrong card becomes a test.

## Commands

| Command            | What it does                                                            |
| ------------------ | ----------------------------------------------------------------------- |
| `npm run dev`      | Start the app                                                           |
| `npm run check`    | Lint, formatting, types and unit tests                                  |
| `npm run test:e2e` | Browser tests on demo data. First run `npx playwright install chromium` |
| `npm run build`    | Production build                                                        |

## Deploy

See [docs/deploy.md](docs/deploy.md).

## Contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Adding a program needs [one file](docs/add-a-program.md).

## License

[MIT](LICENSE)
