@AGENTS.md

# Working in this repo

Read `HANDOFF.md` for the product and the rules. The owner explains this code in interviews, so prefer simple, readable code.

## Commands

- `npm run dev`: start the app. `/demo` needs no sign-in.
- `npm run check`: lint, formatting, types and unit tests.
- `npm run test:e2e`: browser tests on demo data.
- `npm run build`: production build.

## Conventions

- Do not commit, push or open pull requests. The owner does that.
- Shared types are in `src/lib/types.ts`. Rules and screens never see raw GitHub data; only `src/lib/github` does.
- Rules, filters, impact and program scoring are pure functions. They take the time as an input and never call `Date.now()`.
- Dates are ISO 8601 strings, so they can pass from server to browser unchanged.
- Every rule or filter change needs a test. Use the builders in `src/fixtures/builders.ts`. Never use real people's comments.
- Treat GitHub text as untrusted: render it as plain text, never with `dangerouslySetInnerHTML`.
- Never log tokens or personal data, and never send the token to the browser.
- Words on screen are short and everyday. Never rely on color alone.
