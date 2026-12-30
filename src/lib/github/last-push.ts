import type { RawCommit, RawPrDetail } from "./raw";

/**
 * When I last pushed to my pull request, as well as GitHub lets us know.
 *
 * GitHub has no plain answer: `Commit.pushedDate` is deprecated. So we combine
 * three facts and take the latest:
 *
 * 1. Force pushes. The timeline records who did them and when. This is exact.
 * 2. When checks were first created for the newest commit. That happens within
 *    seconds of the push, even if the commit was written days earlier.
 * 3. The committed date. It can be too early (written Monday, pushed Friday),
 *    but it is all we have when a repo runs no checks.
 *
 * Only my own pushes count. If a maintainer or a bot pushed last, I may still
 * need to answer a review, so their push must not look like mine.
 */
export function lastPushByMe(raw: RawPrDetail, me: string, now: string): string | null {
  const mine = me.toLowerCase();
  const times: number[] = [];

  for (const event of raw.forcePushEvents.nodes ?? []) {
    if (event?.actor?.login.toLowerCase() === mine) times.push(Date.parse(event.createdAt));
  }

  const commits = (raw.recentCommits.nodes ?? []).flatMap((node) => (node ? [node.commit] : []));
  commits.forEach((commit, index) => {
    if (!isPushedBy(commit, mine)) return;
    // A wrong clock on my computer must not put the push in the future.
    times.push(Math.min(Date.parse(commit.committedDate), Date.parse(now)));
    const isHead = index === commits.length - 1;
    if (isHead) {
      const suites = raw.headCommit.nodes?.[0]?.commit.checkSuites?.nodes ?? [];
      const created = suites.flatMap((suite) => (suite ? [Date.parse(suite.createdAt)] : []));
      if (created.length > 0) times.push(Math.min(...created));
    }
  });

  return times.length > 0 ? new Date(Math.max(...times)).toISOString() : null;
}

function isPushedBy(commit: RawCommit, me: string): boolean {
  // The committer made this version of the commit, for example by rebasing it.
  // On github.com the committer is GitHub itself, so the author is the person.
  const committer = commit.committer?.user?.login;
  const isGithub = commit.committedViaWeb || committer === "web-flow";
  const person = (isGithub ? undefined : committer) ?? commit.author?.user?.login;
  // An email GitHub does not know. On my own pull request that is most likely me.
  return !person || person.toLowerCase() === me;
}
