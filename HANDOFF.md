# Courtside: project handoff and implementation plan

*Know when the ball is in your court.*

Written 30 Dec 2026 for the Claude Code session that will build this. It is self-contained; you need no earlier conversation. Save it as `HANDOFF.md` in the repo root.

## 0. Name (owner's decision)
- **Courtside (recommended):** from "the ball is in your court", which is exactly what the product tells you.
- **Your Move:** the plainest option.
- **Rejoinder:** means "a reply". Elegant, but fewer people know the word.
- A quick check found other small projects with each name but no well-known open source contribution tracker. The npm names `courtside` and `rejoinder` are taken, which matters only if we publish a package. Domains and trademarks are unchecked.
- Keep the name in one constant, `src/config/site.ts`, so it is easy to change.

## 1. How to work with this file
- Build one phase at a time, in order. Finish its "Done when" list before moving on.
- At the end of a phase: run all checks, tick its boxes here, and tell the owner in plain words what works and what to try.
- Look up current official docs for Next.js, the auth library, GitHub GraphQL and Vercel before using them. Do not rely on memory for versions or limits.
- Never commit secrets. Never commit real people's comments as test data; write synthetic fixtures.
- Ask the owner before pushing, deploying, creating accounts, spending money or posting anything on GitHub.
- The owner will explain this project in interviews: prefer simple, readable code, and explain non-obvious choices.
- If something here proves wrong, say so and update this file.

**First message to give Claude:** "Read HANDOFF.md fully. Do Phase 0 only, then show me what works and what you need from me."

## 2. The product
**Problem:** contributors have PRs and issues spread over many repos. GitHub notifications say that something happened, not whether you must act.

**Promise:** sign in with GitHub and know within 10 seconds what needs you.

**Users:** students and new contributors, especially in programs such as SWoC, GSoC and Outreachy. It must also be useful outside program seasons.

**Principles**
- No setup: no repos to add, no forms, no to-do list to maintain.
- Every open item is in exactly one state: **your turn**, **their turn** or **finished**.
- Every card explains itself, in everyday words.
- Read only. The app never posts, comments or changes anything on GitHub.
- Rules, not AI: predictable, free to run and testable.

**Not in version 1:** issue finder, AI writing, leaderboards, private repos, team accounts, browser extension, chat alerts.

## 3. User flow
**Changed 30 Dec 2026:** the product is now a contributions tracker. It shows every contribution, where it stands and what to do next. It replaces the pages Needs you, Waiting, News and My work.

1. Start page: one sentence, example cards, **Sign in with GitHub** and **Try the demo**.
2. GitHub asks for permission to read public information only.
3. While the first sync runs, the page counts what it found. Then **Home** opens.
4. The user reads a card and presses its one button, which opens the exact place on GitHub.
5. They act there. On return the app syncs, and the card answers: "Done. Now waiting for maya."
6. Optional, later: join a program.

**Four places, in a sidebar**
- **Home:** what needs your action, all your work in numbers, recent merges, recent updates, and your program.
- **Contributions:** everything, in tabs with counts. Search, filters and sort orders. See section 6.
- **Merged PRs** (the address is still `/impact`) and **Programs:** see section 7.

**Open source or personal.** A switch on Home, Contributions and Merged PRs chooses the projects to show. All projects is the default, but merged pull requests in open source are always counted apart, because there other people decide what gets merged. My projects means your own repos, and other people's where GitHub says you are a collaborator. Repos of organizations count as open source. Settings can change any project (`src/lib/projects`). A note always says when a project outside the switch needs your action.

**Colors.** Each project has one color everywhere. The app picks them, and Settings or the contribution page can change them.

Every contribution has its own page and address. Search opens from anywhere with Cmd+K or Ctrl+K. Settings is in the profile menu. Dark is the default theme.

## 4. Contributions (the most important part)
**Changed 30 Dec 2026.** A pull request and the issue it fixes are one contribution, with one card and one page. Each is in exactly one stage (`src/lib/stages`):
- **Needs your action:** a reply, a fix, a decision, a draft to finish, or your own pull request to merge.
- **Assigned, not started:** an issue assigned to you that has no pull request yet.
- **Waiting for others:** with a reviewer or maintainer. Reminders live here.
- **Merged or closed:** merged, or closed without a merge.

Issues you only commented on have no stage. Search finds them.

**The tall card, always in this order**
1. The project's picture and name, on the project's own color.
2. The title.
3. The path, drawn downwards: Opened, Review, Approved, Merged. For issues: Opened, Assigned, Pull request, Merged.
4. The next step in a few words.
5. One button to the exact place on GitHub, or a polite reminder to copy.

Cards in Done are short and grouped by month, because there can be hundreds.

**The contribution page** adds the comment behind the next step, how to do it, the checks and the full path. **No action needed from me** and **Remind me later** move it to Waiting. Both can be undone, and it comes back when something new happens.

**Why:** in a study of 265,325 pull requests, the most common reasons for giving up were trouble with reviewers' comments, no review, and failing checks (arxiv.org/abs/2110.15447).

## 5. The rules engine
A pure function: `evaluate(item, context) -> { state, lane, label, reasons[], since, nextActor }`. It makes no network calls and receives the current time as an input. Each rule is a small file with an id, a test and a plain-language explanation.

**Definitions**
- **Maintainer:** author association is OWNER, MEMBER or COLLABORATOR, or the person submitted a review and has write access.
- **Bot:** GitHub type is Bot, or the login ends in `[bot]`.
- **My last action:** my latest comment, review reply, push or review request, or a PR I opened for the issue. **Corrected 30 Dec 2026:** a review request made by someone else does not count. Use timeline events where possible; commit dates can be misleading after a rebase.
- **Needs an answer:** ignoring code blocks and quoted lines, the comment contains a question mark or uses a request phrase such as "please add" or "could you". **Corrected 30 Dec 2026:** a mention alone is not enough; a maintainer's comment that only mentions me is `unclear-comment`. If the comment addresses someone else first, only the part that names me counts.
- **Praise only:** short text such as "thanks", "LGTM" or emoji, with no question or request.

**Do now, highest priority first**
1. `stale-warning`: a stale bot says it will close my item, and neither I nor a maintainer has written since (corrected 30 Dec 2026). → Reply
2. `issue-at-risk`: someone else has an open PR for my assigned issue, created after I was assigned and after my last action (corrected 30 Dec 2026), or a known time limit is near. → Take a look
3. `deadline-close`: a joined program ends within 7 days, and my PR is approved or has one task left. → the label of that task, or Follow up. Corrected 30 Dec 2026: with no task left, it stays quiet for 2 days after I comment on the approved PR.
4. `changes-requested`: the latest review from a reviewer requests changes and I have not pushed since. → Fix. Corrected 30 Dec 2026: from someone who is not a maintainer it is only Take a look in Do soon, and nothing once a maintainer approves.
5. `unresolved-threads`: an open review thread whose last comment is a maintainer's. → Fix
6. `maintainer-question`: a maintainer's comment after my last action needs an answer. → Reply
7. `cla-needed`: a CLA or DCO check fails, or `license/cla` is pending, which is how CLA Assistant shows "not signed" (corrected 30 Dec 2026). → Fix
8. `checks-failing`: a check fails on my PR and the same check is not failing on the default branch. → Fix

**Do soon, highest priority first**
9. `re-request-review`: I pushed after changes were requested, no threads await me, and the maintainer who asked is not requested again. → Follow up. Corrected 30 Dec 2026: a request to a different person does not stop it; a comment from me after the push does.
10. `merge-conflict`: conflict with the base branch. Do now instead if the PR is approved. → Fix
11. `unclear-comment`: a maintainer's comment is neither a clear request nor praise. → Take a look
12. `start-assigned`: assigned to me for 5 days with no linked PR. → Start
13. `draft-idle`: my draft PR has been untouched for 7 days. → Fix
14. `label-missing`: a merged PR that should count for a joined program lacks its label. → Follow up
15. `follow-up`: it is their turn and the waiting limit has passed. → Follow up

**Their turn:** review requested, all threads answered, approved but not merged, waiting for assignment, or checks waiting for a maintainer to approve the run. Name the next person when known.

**Must stay silent:** praise, routine bot messages, commands for bots such as `/retest` (corrected 30 Dec 2026), chat between others, and checks also failing on the default branch.

**Issues I only commented on** appear in My work. They reach Needs you only if I am assigned or mentioned.

**Follow-up timing**
- Start with 7 days. Phase 6 replaces it with the repo's median first maintainer response over its last 20 outside PRs, kept between 3 and 21 days, when at least 5 samples exist.
- Offer a polite message to copy. After two follow-ups with no answer, suggest moving on.
- After 14 days with no activity from anyone, mark it Stale and suggest following up, finishing or closing.

**Order within a list:** rule priority, then closest to merging, then longest wait.

**Clearing:** cards are recalculated from GitHub each time, so they vanish once the user acts.

**Conflicting signals:** if any rule says it is my turn, it is my turn. If data is missing or still being computed, show "Checking…"; never guess.

## 6. Finding things
**Changed 30 Dec 2026:** the filter panel and sort orders are back in a simpler form (`src/lib/filters`). Saved views are gone.

- Plain tabs, each with a count: Open PRs (the first), Merged PRs, Closed PRs, Open issues, Closed issues and All.
- Project and next step filters are always on the page. The rest is under More filters.
- Finished work is grouped by project, open source first, so a busy week in one project cannot hide the others.
- Search in the title, project, number and people. Every word must match.
- Filters: project, next step, your part, review, problems, last activity, program and label. Choices in one group widen the list, and groups narrow it. Each shows how many it would give.
- The tab, search and choices are in the address, so Back and bookmarks work.
- With no matches, say so and offer to clear them. Never show "All clear".

## 7. Impact and Programs
**Impact**
- Total merged PRs, number of projects, merges by month, and a block for each project. Corrected 30 Dec 2026: by project, no longer by organization.
- **Copy summary** copies a few plain lines for a resume, with a GitHub link to check them.
- Merged PRs in the user's own repos are shown separately, so the total stays honest.
- Later: a public profile page, off by default, with a link for a resume.

**Programs**
- One typed config file per program: name, official link, dates, time zone, label patterns, levels, points, certificate target, project list, and the date the rules were last checked.
- Validate every config in automated tests, so outside contributors can add programs safely.
- Users join with one click, and can add or remove any PR by hand.
- Always say "Estimate. The official leaderboard decides."

**SWoC Season 7 (rules re-read from swoc.in/tour and swoc.in/projects on 30 Dec 2026; check again before release)**
- Merges from 1 Jan 2027 to 30 Mar 2027 count, both days included. Confirm which time zone SWoC uses.
- Easy 20, Medium 30, Hard 40 points. Leaderboard opens 5 Jan. Two merged PRs earn the certificate (owner's figure; not found on swoc.in on 30 Dec).
- **Corrected 30 Dec 2026:** a PR needs both the `SWoC27` label and a level label. Missing either one means 0 points, so we show 0 points plus a warning and what it would earn once labelled.
- **Corrected 30 Dec 2026:** Beginner, Intermediate and Advanced are only for industry projects (+50, +150, +200). On any other project they subtract 50, 150 and 200. They are not synonyms for Easy, Medium and Hard.
- With two level labels, the lowest one counts. PRs to your own project earn nothing.
- SWoC label: any label containing "swoc", ignoring case.
- Level labels, ignoring case: `\bhard\b|level[ -]?3`, `\bmedium\b|level[ -]?2`, `\beasy\b|level[ -]?1`, and `beginner`, `intermediate`, `advanced` as above.
- If the PR has no level label, show the linked issue's level as the points it could earn, but count 0 until the PR itself is labelled.
- Find linked issues from GitHub's closing references, plus "fixes / closes / resolves #123" in the PR text.
- The owner has a working script and project list at `~/Documents/SWoC/update.py` and `projects.json`. Read them for reference; never modify that folder. The project list is public at swoc.in/projects (confirmed 30 Dec 2026; 232 repositories, slightly different from `projects.json`).

**GSoC and Outreachy (after launch):** no points. The user picks target organizations and sees their contributions there. Read the official sites for current dates and rules first.

## 8. Technical design
**Stack:** Next.js (App Router), strict TypeScript, Tailwind, Vitest, Playwright, Vercel. Postgres with Drizzle only from Phase 6. One app, no monorepo.

**Sign-in**
- Use a GitHub OAuth App with **no scopes**, which gives read access to public information only.
- Auth libraries often request `read:user` and `user:email` by default. Override that, and check GitHub's consent screen.
- Phases 1 to 5: keep the token in an encrypted, HTTP-only session cookie. Never send it to browser code.

**Fetching (changed 30 Dec 2026)**
- **Read:** the server asks GitHub GraphQL, and `/api/work` streams the answer as NDJSON, one JSON object per line: progress first, then the result. The server keeps no copy of anyone's work.
- The first sync reads everything. Later ones read all open work, because a failed check does not mark a PR as updated, but only the finished work that changed.
- **Save:** `src/lib/sync` merges the answer into a copy in the browser (IndexedDB), so the app opens at once, even if GitHub is down. Two tabs share one sync. Signing out deletes the copy, and accounts never mix.
- **Decide:** the rules and stages are worked out from the saved data. Every screen and count uses that one result.
- A sync runs on opening, on return to the tab, every two minutes while visible, and on Refresh.
- If GitHub partly fails, keep the older data for what is missing, and say so.
- GitHub search returns at most 1,000 results per query, so long histories are split by date. `mergeable` can be UNKNOWN at first; retry shortly after.
- Convert API responses into our own types in one place. Rules and screens never see raw GitHub data.

**Folders (corrected 30 Dec 2026)**
- `src/app`: pages and routes
- `src/components`: `screens` has one file per page; the other folders hold their parts
- `src/lib/github`: queries, paging, conversion
- `src/lib/sync`: reading, merging and saving the work in the browser
- `src/lib/rules`: engine, one file per rule, tests
- `src/lib/stages`: the four stages, the path and the project colors
- `src/lib/storage`: your choices. One interface, in the browser or a database
- `src/lib/impact`: merged work in numbers
- `src/programs`: one config per program
- `src/fixtures`: synthetic data for tests and the demo

**Main types:** `WorkItem`, `Person`, `Comment`, `ReviewThread`, `Check`, `Verdict`, `Reason`, `Card`, `Program`, `Contribution`.

**Security**
- Treat all GitHub text as untrusted: show it as plain text, never as raw HTML.
- Keep tokens and personal data out of logs and analytics.
- Protect scheduled routes with a secret, and validate all input.

**Design**
- Calm and uncluttered, light and dark themes, works at 360px wide.
- Never rely on color alone. Meet WCAG AA contrast. Visible keyboard focus.
- Design loading, empty, error, signed-out and rate-limited states for every screen.

## 9. Phases

**Status, 30 Dec 2026:** the code for Phases 0 to 6 and the documents for Phase 8 are written. Unticked boxes and every "Done when" line still need the owner: a real sign-in, a first commit so CI runs, sorting real items by hand, deployment and user tests. Phase 7 is not started, because it needs an owner decision first.

**Redesign, 30 Dec 2026:** the screens were rebuilt as described in sections 3, 4 and 6. Ticked boxes below about Needs you, My work, filters, the tour and saved views describe the first version, which is gone. Still open: the first sync on the owner's real account, and 3 friends trying the daily flow without help.

### Phase 0: Setup
- [x] Next.js app with strict TypeScript, Tailwind, linting and formatting
- [x] Vitest and Playwright, each with one passing test
- [x] GitHub Actions: lint, types, tests, build
- [x] `.env.example`, `.gitignore`, MIT license, short README, `CLAUDE.md` with commands and conventions

**Done when:** a fresh clone runs by following the README, and CI passes.
**Needed from owner:** the repo, and a GitHub OAuth App for local use. Give exact steps, including the callback URL.

### Phase 1: Sign-in and data
- [x] Sign in, sign out, encrypted session, no scopes requested
- [x] All searches and details, with paging, batching, caching and rate-limit handling
- [x] Conversion to our types, tested with synthetic responses
- [x] A plain My work list to inspect the data

**Done when:** the list matches the owner's PRs and issues on github.com, and no token reaches the browser.

### Phase 2: Rules engine
- [x] Definitions and all rules in section 5, except `deadline-close` and `label-missing` (Phase 5)
- [x] For each rule: a test where it fires, one where it stays quiet, and one where it clears
- [x] A test that every open item gets exactly one state
- [x] A development-only page showing each item's verdict and reasons

**Done when:** the owner has sorted their real open items by hand and every one matches. Each mismatch becomes a test.

### Phase 3: Needs you screen
- [x] Summary, four lists, cards, checklists, links to exact places
- [x] "Why is this here?", help hints, copyable follow-up messages, skippable three-step tour
- [x] News since last visit, stored in the browser for now
- [x] Demo mode with synthetic data, no sign-in needed
- [x] All states, phone layout, both themes, keyboard use

**Done when:** someone new to the app can say what to do next within 10 seconds, using the demo.

### Phase 4: My work and filters, then first deploy
- [x] Filter logic as tested pure functions, shared by both screens
- [x] Everything in section 6 except program filters, snoozed and saved views
- [x] Browser tests for combining, clearing, Back button, hidden Do now warning and no matches
- [ ] Deploy to Vercel with a separate production OAuth App

**Done when:** the owner uses the live site for their daily SWoC check.

### Phase 5: Impact and Programs
- [x] Impact totals, organization split and monthly chart
- [x] Program config format, validation and SWoC Season 7
- [x] Join, progress, certificate count, manual add and remove (browser storage)
- [x] `deadline-close` and `label-missing` rules, plus program and difficulty filters

**Done when:** SWoC totals match the owner's tracker, including PRs merged on the first and last day of the season.

### Phase 6: Saved preferences
- [x] Postgres and Drizzle: users, settings, snoozes, corrections, saved views, program choices, last visit
- [x] Move existing browser data over on first sign-in
- [x] Snooze: tomorrow, next week, or until something changes
- [x] Not my turn: hides a card until there is new activity
- [x] Saved views and follow-up timing per repo
- [ ] Optional public Impact page
- [x] "Delete my data" removes everything; short privacy page

**Done when:** preferences follow the user across devices, and a deletion test finds no rows left.

### Phase 7: Email reminders
- [ ] Off by default. The user enters and confirms an address, so no extra GitHub permission is needed
- [ ] Encrypt stored tokens, with the key kept outside the database
- [ ] Daily job, at most one email a day, only when something new enters Do now
- [ ] Record what was sent, so retries never send duplicates
- [ ] One-click unsubscribe, and clear handling of revoked GitHub access

**Done when:** a test comment causes exactly one email, even if the job runs twice.
**Owner decision first:** sending to other people normally needs a domain you own, which costs money. If you'd rather not pay, launch with in-app reminders only. Check Vercel's current free-plan limits on scheduled jobs too.

### Phase 8: Open source launch
- [ ] README: what it is, GIF, live link, demo link, setup, how the rules work
- [x] Contributing guide, code of conduct, issue and PR templates, security policy
- [x] "Add a program" and "Report a wrong card" guides
- [x] Well-described starter issues (in `docs/starter-issues.md`, ready to post; 7 left on 30 Dec 2026, after two were built)
- [ ] Security review, accessibility check, and a test of the README on a fresh clone

**Done when:** 5 SWoC friends each say what to do next within 10 seconds, without help.

**After launch, if users ask:** GSoC, Outreachy, Hacktoberfest, Telegram or Discord alerts, browser extension.

## 10. Testing rules
- Every rule and filter change comes with a test. Every wrong card reported becomes a test.
- Always pass a fixed clock into tests. Cover time zones and season boundary dates.
- Browser tests run on demo data, never on live GitHub.
- Before calling a phase done, run lint, types, unit tests, browser tests and a production build, and report any failure honestly.

## 11. Main risks
- **Wrong cards lose trust:** explain every card, test on real items early, make corrections easy.
- **GitHub limits:** fetch details only for open items, cache, and show clear messages.
- **Too much scope:** Phases 0 to 4 are already a useful product. Ship them before adding more.
- **Similar tools exist:** FirstIssue.dev, PR Pulse, OSS Autopilot, OSSfolio. Our difference is the "whose turn is it" view. Do not claim to be the first or only one.

## 12. Owner checklist
- [ ] Choose the name and create an empty public repo
- [ ] Copy this file into it as `HANDOFF.md`
- [ ] Create the GitHub OAuth App when Phase 0 asks
- [ ] Sort your own open items by hand in Phase 2
- [ ] Create the Vercel account in Phase 4, and the database in Phase 6
- [ ] Decide on a domain and email before Phase 7
