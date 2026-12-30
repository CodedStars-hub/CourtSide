# Deploy to Vercel

1. Import the repository at <https://vercel.com/new>. The default Next.js settings work.
2. Create a **second** GitHub OAuth App for production, so local and live sign-in stay separate:
   - **Homepage URL:** `https://your-site.example`
   - **Authorization callback URL:** `https://your-site.example/api/auth/callback`
3. In Vercel, add these for the Production environment: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `APP_URL` (your site, no slash at the end), and `SESSION_SECRET`. Create a new secret with `openssl rand -base64 32`; do not reuse the local one.
4. Deploy, then sign in once and check that GitHub asks for public information only.

## Optional: a database

Without one, preferences stay in each browser. To save them to the account:

1. Create a Postgres database. Any provider works. Use your provider's **pooled** connection string for the app, because each Vercel instance opens its own connections.
2. Run `DATABASE_URL="..." npm run db:migrate` once, and again after an update that adds files to `drizzle`.
3. Add `DATABASE_URL` in Vercel and deploy again.

## Good to know

- Fetched GitHub data is cached in the server's memory for about two minutes. Each Vercel instance has its own cache, so some refreshes ask GitHub again.
- Preview deployments have their own addresses, which do not match the OAuth callback. Sign-in works only on the production address; the demo works everywhere.
