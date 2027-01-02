import type { Comment, Preferences, Review, ReviewThread, WorkData, WorkItem } from "@/lib/types";
import { swoc7 } from "@/programs/swoc-7";
import { check, daysAgo, linkTo, makeIssue, makePr, ME, person } from "./builders";

/**
 * A made-up contributor for the demo. Every repo, person and comment is invented.
 * All dates are relative to `now`, so the demo always looks fresh, and the same
 * `now` always gives the same data.
 */
export function demoWork(now: string): WorkData {
  const ago = (days: number) => daysAgo(days, now);
  return {
    me: { login: ME, avatarUrl: null },
    items: [...needsMe(ago), ...waitingOnThem(ago), ...onlyInMyWork(ago), ...finished(ago)].map(
      (item) => ({
        ...item,
        repo: { ...item.repo, avatarUrl: `/demo/${item.repo.name}.svg` },
      }),
    ),
    fetchedAt: now,
    warnings: [],
    followUpDays: { "example-labs/flashkv": 5 },
  };
}

export function demoPreferences(now: string): Preferences {
  return {
    joinedPrograms: [swoc7.id],
    // The invented repos are not on the real project list, so they are added by hand.
    programOverrides: {
      [swoc7.id]: {
        "example-labs/flashkv#6": "include",
        "example-tools/logpretty#35": "include",
        "example-tools/cronkit#27": "include",
        "example-tools/cronkit#24": "include",
        "example-labs/flashkv#2": "include",
      },
    },
    snoozes: {},
    notMyTurn: {},
    followUpDays: {},
    followUpsSent: {},
    projects: {},
    projectScope: "all",
    lastVisitAt: daysAgo(1.5, now),
  };
}

type Ago = (days: number) => string;

function needsMe(ago: Ago): WorkItem[] {
  const emptyInputIssue = makeIssue(
    {
      ...at("example-labs/flashkv", 4),
      title: "Crash when a key is empty",
      author: person("maya"),
      labels: ["bug", "SWoC27", "Easy"],
      createdAt: ago(9),
      updatedAt: ago(7),
    },
    { assignedToMeAt: ago(7) },
  );

  return [
    emptyInputIssue,
    makePr(
      {
        ...at("example-labs/flashkv", 6),
        title: "Handle empty input",
        body: "Fixes #4",
        labels: ["bug", "SWoC27", "Easy"],
        createdAt: ago(4),
        updatedAt: ago(2),
        comments: [
          says(
            "maya",
            "Can you add a test for empty input?",
            ago(2),
            "example-labs/flashkv/pull/6",
          ),
        ],
      },
      {
        requestedReviewers: ["maya"],
        reviewRequestedAt: ago(4),
        lastPushAt: ago(4),
        checks: [check("test", "passing", { url: null })],
        closesIssues: [linkTo(emptyInputIssue)],
      },
    ),
    makePr(
      {
        ...at("example-tools/logpretty", 31),
        title: "Add a color theme option",
        labels: ["enhancement"],
        createdAt: ago(8),
        updatedAt: ago(1),
      },
      {
        reviewDecision: "changes-requested",
        requestedReviewers: [],
        reviewRequestedAt: ago(8),
        lastPushAt: ago(5),
        reviews: [
          reviewed(
            "ines",
            "changes-requested",
            "Good start. Please keep the old colors as the default.",
            ago(1),
            "example-tools/logpretty/pull/31",
          ),
        ],
        threads: [
          discussion("src/theme.ts", [
            says(
              "ines",
              "This name is a bit long. Could we call it `theme`?",
              ago(1),
              "example-tools/logpretty/pull/31",
            ),
          ]),
        ],
        checks: [
          check("lint", "failing", { url: null, completedAt: ago(5) }),
          check("test", "passing", { url: null }),
        ],
      },
    ),
    makeIssue(
      {
        ...at("example-studio/pixelgrid", 18),
        title: "Grid lines disappear when zoomed out",
        author: person("leo"),
        labels: ["bug", "good first issue"],
        createdAt: ago(12),
        updatedAt: ago(1),
      },
      {
        assignedToMeAt: ago(4),
        linkedPullRequests: [
          {
            id: "example-studio/pixelgrid#29",
            number: 29,
            title: "Keep grid lines visible at any zoom",
            url: "https://github.com/example-studio/pixelgrid/pull/29",
            state: "open",
            author: person("tariq"),
            createdAt: ago(1),
            labels: [],
          },
        ],
      },
    ),
    makePr(
      {
        ...at("example-labs/tinyqueue", 44),
        title: "Retry failed jobs with a delay",
        createdAt: ago(10),
        updatedAt: ago(1),
      },
      {
        reviewDecision: "changes-requested",
        requestedReviewers: [],
        reviewRequestedAt: ago(9),
        lastPushAt: ago(1),
        reviews: [
          reviewed(
            "sam",
            "changes-requested",
            "Please limit the number of retries.",
            ago(3),
            "example-labs/tinyqueue/pull/44",
          ),
        ],
      },
    ),
    makePr(
      {
        ...at("example-tools/cronkit", 27),
        title: "Support weekday names",
        labels: ["enhancement", "SWoC27", "Medium"],
        createdAt: ago(6),
        updatedAt: ago(3),
      },
      {
        requestedReviewers: ["noor"],
        reviewRequestedAt: ago(6),
        lastPushAt: ago(6),
        mergeable: "conflict",
      },
    ),
    makeIssue(
      {
        ...at("example-studio/pixelgrid", 22),
        title: "Add a keyboard shortcut for undo",
        author: person("leo"),
        labels: ["good first issue"],
        createdAt: ago(15),
        updatedAt: ago(6),
        comments: [
          says(
            "leo",
            `Assigned to @${ME}, go ahead!`,
            ago(6),
            "example-studio/pixelgrid/issues/22",
          ),
        ],
      },
      { assignedToMeAt: ago(6) },
    ),
    makeIssue(
      {
        ...at("example-labs/tinyqueue", 39),
        title: "Document how to clear a queue",
        author: person(ME),
        assignees: [],
        myRoles: ["author"],
        labels: ["documentation"],
        createdAt: ago(21),
        updatedAt: ago(21),
      },
      { assignedToMeAt: null },
    ),
  ];
}

function waitingOnThem(ago: Ago): WorkItem[] {
  return [
    makePr(
      {
        ...at("example-labs/flashkv", 9),
        title: "Speed up reading large files",
        createdAt: ago(3),
        updatedAt: ago(3),
      },
      { requestedReviewers: ["sam"], reviewRequestedAt: ago(3), lastPushAt: ago(3) },
    ),
    makePr(
      {
        ...at("example-tools/logpretty", 35),
        title: "Show dates in local time",
        labels: ["SWoC27", "Easy"],
        createdAt: ago(6),
        updatedAt: ago(1.4),
      },
      {
        reviewDecision: "approved",
        requestedReviewers: [],
        reviewRequestedAt: ago(6),
        lastPushAt: ago(5),
        reviews: [
          reviewed(
            "ines",
            "approved",
            "LGTM, thanks!",
            ago(1.4),
            "example-tools/logpretty/pull/35",
          ),
        ],
      },
    ),
    makePr(
      {
        ...at("example-labs/tinyqueue", 47),
        title: "Fix a typo in the error message",
        createdAt: ago(1),
        updatedAt: ago(1),
      },
      {
        requestedReviewers: [],
        reviewRequestedAt: null,
        lastPushAt: ago(1),
        checks: [check("build", "needs-approval", { url: null, failsOnDefaultBranch: null })],
      },
    ),
    makePr(
      {
        ...at("example-studio/pixelgrid", 25),
        title: "Remember the last used color",
        createdAt: ago(7),
        updatedAt: ago(2),
      },
      {
        requestedReviewers: [],
        reviewRequestedAt: ago(7),
        lastPushAt: ago(2),
        threads: [
          discussion("src/colors.ts", [
            says(
              "leo",
              "What happens if storage is full?",
              ago(4),
              "example-studio/pixelgrid/pull/25",
            ),
            says(
              ME,
              "It falls back to black. I added a test for it.",
              ago(2),
              "example-studio/pixelgrid/pull/25",
            ),
          ]),
        ],
      },
    ),
    makePr(
      {
        ...at("example-tools/cronkit", 30),
        title: "Explain time zones in the guide",
        labels: ["documentation"],
        createdAt: ago(4),
        updatedAt: ago(4),
      },
      {
        requestedReviewers: ["noor"],
        reviewRequestedAt: ago(4),
        lastPushAt: ago(4),
        checks: [
          check("links", "failing", {
            url: null,
            completedAt: ago(4),
            failsOnDefaultBranch: true,
          }),
        ],
      },
    ),
    makeIssue(
      {
        ...at("example-docs/handbook", 52),
        title: "Add a page about writing good bug reports",
        author: person(ME),
        assignees: [],
        myRoles: ["author"],
        labels: ["documentation"],
        createdAt: ago(5),
        updatedAt: ago(3),
        comments: [says("priya", "Thanks! 🎉", ago(3), "example-docs/handbook/issues/52")],
      },
      { assignedToMeAt: null },
    ),
    makeIssue(
      {
        ...at("example-studio/pixelgrid", 27),
        title: "Export button is hidden on small screens",
        author: person(ME),
        assignees: [person("tariq")],
        myRoles: ["author"],
        labels: ["bug"],
        createdAt: ago(9),
        updatedAt: ago(6),
      },
      { assignedToMeAt: null },
    ),
    // GitHub has not worked out yet whether this one can be merged.
    makePr(
      {
        ...at("example-labs/flashkv", 11),
        title: "Add a command to list all keys",
        createdAt: ago(0.04),
        updatedAt: ago(0.04),
      },
      {
        requestedReviewers: ["maya"],
        reviewRequestedAt: ago(0.04),
        lastPushAt: ago(0.04),
        mergeable: "unknown",
      },
    ),
  ];
}

function onlyInMyWork(ago: Ago): WorkItem[] {
  return [
    makePr(
      {
        ...at("example-docs/handbook", 55),
        title: "Draft: first steps with Git",
        createdAt: ago(2),
        updatedAt: ago(1),
      },
      {
        isDraft: true,
        requestedReviewers: [],
        reviewRequestedAt: null,
        lastPushAt: ago(1),
      },
    ),
    makeIssue(
      {
        ...at("example-tools/logpretty", 14),
        title: "Support reading logs from a URL",
        author: person("ben"),
        assignees: [],
        myRoles: ["commenter"],
        createdAt: ago(30),
        updatedAt: ago(8),
        comments: [
          says(ME, "I would find this useful too.", ago(10), "example-tools/logpretty/issues/14"),
          says("ines", "Noted, we will plan it.", ago(8), "example-tools/logpretty/issues/14"),
        ],
      },
      { assignedToMeAt: null },
    ),
  ];
}

function finished(ago: Ago): WorkItem[] {
  const merged = (repo: string, number: number, title: string, days: number, by: string) =>
    makePr(
      {
        ...at(repo, number),
        title,
        state: "merged",
        createdAt: ago(days + 5),
        updatedAt: ago(days),
        closedAt: ago(days),
        mergedAt: ago(days),
        closedBy: by,
        detail: "light",
      },
      {
        reviewDecision: null,
        requestedReviewers: [],
        reviewRequestedAt: null,
        lastPushAt: null,
        mergeable: "unknown",
      },
    );

  return [
    // During the season this one shows the "label missing" card: it has no level label.
    {
      ...merged("example-tools/cronkit", 24, "Accept spaces in schedules", 1.3, "noor"),
      labels: ["SWoC27"],
    },
    {
      ...merged("example-labs/flashkv", 2, "Add an install guide", 20, "maya"),
      labels: ["SWoC27", "Easy"],
    },
    merged("example-labs/tinyqueue", 21, "Add a progress bar", 48, "sam"),
    merged(`${ME}/study-timer`, 5, "Add dark mode", 70, ME),
    merged("example-docs/handbook", 33, "Fix broken links", 95, "priya"),
    merged("example-studio/pixelgrid", 9, "Add a dotted brush", 130, "leo"),
    merged("example-docs/handbook", 19, "Explain pull requests with pictures", 190, "priya"),
    merged("example-tools/logpretty", 7, "Print errors in red", 255, "ines"),
    {
      ...merged("example-studio/pixelgrid", 20, "Add a second toolbar", 1, "leo"),
      state: "closed",
      mergedAt: null,
    },
  ];
}

/** The fields that place an item in a repo. */
function at(repo: string, number: number) {
  return { repo, number };
}

/** `place` is the page the comment is on, such as "example-labs/flashkv/pull/6". */
function says(by: string, body: string, createdAt: string, place: string): Comment {
  const id = `issuecomment-${by}-${body.length}`;
  return {
    id: `${place}#${id}`,
    author: person(by),
    isMaintainer: by !== ME,
    body,
    createdAt,
    url: `https://github.com/${place}#${id}`,
  };
}

function reviewed(
  by: string,
  state: Review["state"],
  body: string,
  submittedAt: string,
  place: string,
): Review {
  const id = `pullrequestreview-${by}`;
  return {
    id: `${place}#${id}`,
    author: person(by),
    isMaintainer: true,
    state,
    body,
    submittedAt,
    url: `https://github.com/${place}#${id}`,
  };
}

function discussion(path: string, comments: Comment[]): ReviewThread {
  const [first] = comments;
  return { id: first.id, isResolved: false, isOutdated: false, path, url: first.url, comments };
}
