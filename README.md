# Courtside

**Know when the ball is in your court.**

Courtside reads your open source pull requests and issues on GitHub and tells you which ones need you, and which are waiting on someone else. GitHub notifications say that something happened. Courtside says whether you have to act.

- **Needs you:** one card per piece of work, with what to do and a button to the exact place on GitHub.
- **My work:** everything you opened, were assigned or commented on, with filters.
- **Impact:** your merged pull requests by organization and month.
- **Programs:** progress in programs such as Social Winter of Code (SWoC), as an estimate.

It is read only: it never posts, comments or changes anything on GitHub. It uses fixed rules, not AI, and every card explains why it is there.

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
   - **Authorization callback URL:** `http://localhost:3000/api/auth/callback`
3. Choose **Register application**, then **Generate a new client secret**.
4. Copy the example settings, then fill in the client ID and secret:

   ```bash
   cp .env.example .env.local
   openssl rand -base64 32   # paste the result as SESSION_SECRET
   ```

5. Restart `npm run dev` and choose **Sign in with GitHub**.

GitHub's permission page should ask for public information only. Courtside requests no scopes.

## Settings

| Name                                       | Needed     | What it does                                           |
| ------------------------------------------ | ---------- | ------------------------------------------------------ |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | To sign in | From your GitHub OAuth App                             |
| `SESSION_SECRET`                           | To sign in | Encrypts the session cookie. At least 32 characters    |
| `APP_URL`                                  | To sign in | Where the app runs, such as `http://localhost:3000`    |
| `DATABASE_URL`                             | No         | Postgres. Without it, preferences stay in your browser |

To save preferences in a database, set `DATABASE_URL` and run `npm run db:migrate`.

## How the rules work

1. `src/lib/github` fetches your items and converts them to our own types.
2. `src/lib/rules` checks each item against 15 small rules, in priority order. It is a pure function with no network calls, and the current time is an input, so the same data always gives the same answer.
3. If any rule says it is your turn, it is your turn. Otherwise it is their turn, and the card says who moves next.
4. When you act on GitHub and come back, the cards are worked out again and the finished one is gone.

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
