# Starter issues

Ready to copy into GitHub issues. Check that each one still applies first.

### 1. Add a program: GSoC

**Why:** many contributors take part in Google Summer of Code, which has no points. **Do:** read the current official dates, then follow `docs/add-a-program.md` with `levels: []`. **Done when:** joining it shows progress without points, and the program tests pass.

### 2. Recognize more stale bots

**Why:** projects word their stale warnings differently, and a missed one can lose someone's work. **Do:** collect five common wordings, rewrite them with made-up names, and add a test for each. **Done when:** every example fires `stale-warning`, and an ordinary bot message does not.

### 3. Recognize praise in more languages

**Why:** "gracias" or "merci" from a maintainer should not ask you to act. **Do:** extend the praise check in `src/lib/rules/text.ts`. **Done when:** the new words stay silent, and "merci, can you add a test?" still needs a reply.

### 4. Export contributions as CSV

**Why:** some contributors keep a spreadsheet. **Do:** export the list on screen. Protect against spreadsheet formulas in titles, such as `=1+1`. **Done when:** tests cover commas, quotes, line breaks and formulas.

### 5. Better help for merge conflicts

**Why:** a first conflict is scary. **Do:** improve the `steps` in the `merge-conflict` rule with exact, safe steps. **Done when:** a beginner can follow it without searching the web.

### 6. High contrast check

**Why:** some people use forced colors in Windows. **Do:** view every demo screen with forced colors and fix anything that disappears. **Done when:** stages, focus and the current page are visible, with before and after screenshots.

### 7. Print styles for Impact

**Why:** some programs ask for a PDF. **Do:** hide navigation and keep the chart readable in print. **Done when:** Impact prints cleanly on one or two pages.
