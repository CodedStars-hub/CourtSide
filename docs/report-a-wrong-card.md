# Report a wrong card

A wrong card is a bug, even if it is only slightly wrong.

1. Open the contribution and note its stage and next step.
2. [Open an issue](https://github.com/CodedStars-hub/CourtSide/issues/new?template=wrong-card.yml) with:
   - what the card said
   - what you expected: Needs your action, Assigned not started, Waiting for others, or Merged or closed
   - what happened on GitHub, in order, such as "maintainer asked a question, I replied, then pushed"
   - a link, if you are happy to share it. It must be public
3. Please describe comments in your own words instead of copying other people's text.

Until it is fixed, choose **No action needed from me** on its page to move it to Waiting. It comes back if there is new activity.

## Fix one yourself

1. Find the rule in `src/lib/rules/rules`. File names match the rule ids. If only the stage is wrong, look in `src/lib/stages/stages.ts`.
2. Add a failing test that repeats the situation with made-up names.
3. Fix the rule, then run `npx vitest run src/lib/rules src/lib/stages`.
