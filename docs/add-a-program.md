# Add a program

Each program is one file in `src/programs`. You do not need to change any screen.

1. Read the program's **official** rules. Note the dates, time zone, labels, points and project list, and the page where you found them.
2. Copy `src/programs/swoc-7.ts` and change the values. The `Program` type in `src/lib/types.ts` explains each field.
3. Add your program to the list in `src/programs/index.ts`.
4. Run `npx vitest run src/programs`. The tests check every program: dates, time zone, label patterns, project names and duplicates.
5. Open a pull request with links to the official pages.

## Good to know

- `startDate` and `endDate` both count, in the program's own time zone. If the site does not state one, choose the organizers' and say so in `notes`.
- Label patterns are regular expressions and ignore upper and lower case. Use `\\b` around short words, so "hard" does not match "hardware".
- If a rule is unclear, write it in `notes`. Do not guess silently.
- Set `rulesCheckedOn` to the day you read the rules.
- Include a project list only if the program publishes it.
