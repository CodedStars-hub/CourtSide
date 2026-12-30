# Contributing

Thank you for helping. Beginners are welcome.

## Set up

Follow "Run it" in the [README](README.md). The demo works without signing in, so you can do most tasks with no GitHub setup.

## Make a change

1. Pick an issue and comment that you would like to work on it. For something new, open an issue first.
2. Create a branch, and keep the change to one topic.
3. Add or update a test. Every change to a rule or stage needs one.
4. Run `npm run check`. If you changed a screen, also run `npm run test:e2e`.
5. Open a pull request that says what changed and how you tested it. Add a screenshot for visual changes.

## Where things are

| Folder                   | What is there                                         |
| ------------------------ | ----------------------------------------------------- |
| `src/app`                | Pages and API routes                                  |
| `src/components/screens` | One file per page. The other folders hold their parts |
| `src/lib/github`         | Fetching, and conversion to our types                 |
| `src/lib/sync`           | Saving the work in the browser                        |
| `src/lib/rules`          | The rules, one file each                              |
| `src/lib/stages`         | The four stages, and the path on each card            |
| `src/lib/impact`         | Merged work in numbers                                |
| `src/lib/storage`        | Saved choices                                         |
| `src/programs`           | One file per program                                  |
| `src/fixtures`           | Made-up data for tests and the demo                   |

Shared types are in `src/lib/types.ts`. Read that file first.

## Please keep to these

- Rules, stages and scoring are pure functions. Pass the time in; do not call `Date.now()`.
- Never put real people's comments in tests. Use the helpers in `src/fixtures/builders.ts`.
- Show GitHub text as plain text, never as HTML.
- Write short, everyday words on screen, and never rely on color alone.
- Courtside is read only. We do not accept features that write to GitHub.

## Guides

- [Add a program](docs/add-a-program.md)
- [Report a wrong card](docs/report-a-wrong-card.md)

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).
