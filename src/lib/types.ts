/**
 * The app's own types. GitHub's raw data is converted to these in one place
 * (src/lib/github), so the rules and screens never depend on GitHub's API shape.
 *
 * Every date is an ISO 8601 string in UTC, for example "2027-01-01T09:30:00Z".
 */

import type { ColorName } from "@/config/project-colors";

// ---------- People and conversations ----------

export interface Person {
  login: string;
  /** GitHub says the account is a Bot, or the login ends in "[bot]". */
  isBot: boolean;
}

export interface Comment {
  id: string;
  author: Person;
  /** See "Maintainer" in HANDOFF.md section 5. */
  isMaintainer: boolean;
  body: string;
  createdAt: string;
  url: string;
}

export interface Review {
  id: string;
  author: Person;
  isMaintainer: boolean;
  state: "approved" | "changes-requested" | "commented" | "dismissed";
  body: string;
  submittedAt: string;
  url: string;
}

export interface ReviewThread {
  id: string;
  isResolved: boolean;
  isOutdated: boolean;
  /** File the thread is about. */
  path: string;
  url: string;
  /** Oldest first. */
  comments: Comment[];
}

export interface Check {
  name: string;
  state: "passing" | "failing" | "pending" | "needs-approval";
  url: string | null;
  /** When it finished, if known. */
  completedAt: string | null;
  /** The same check also fails on the default branch. null means we could not tell. */
  failsOnDefaultBranch: boolean | null;
}

// ---------- Work items ----------

export interface Repo {
  owner: string;
  name: string;
  /** "owner/name" */
  fullName: string;
  url: string;
  /** The owner's picture on GitHub. */
  avatarUrl?: string | null;
  /** The signed-in user owns this repo. */
  isMine: boolean;
  /** It belongs to an organization, not to one person. */
  isOrg: boolean;
}

export type MyRole = "author" | "assignee" | "commenter";

export interface LinkedItem {
  /** "owner/repo#12", the same format as WorkItem.id. */
  id: string;
  number: number;
  title: string;
  url: string;
  state: "open" | "closed" | "merged";
  author: Person;
  createdAt: string;
  labels: string[];
}

export interface PullRequestDetails {
  isDraft: boolean;
  /** GitHub's overall decision. null when the repo does not require reviews. */
  reviewDecision: "approved" | "changes-requested" | "review-required" | null;
  /** Oldest first. */
  reviews: Review[];
  threads: ReviewThread[];
  /** People or teams asked for a review who have not given one yet. */
  requestedReviewers: string[];
  /** When a review was last requested. */
  reviewRequestedAt: string | null;
  /** When I last requested one myself. Others can request reviews too. */
  reviewRequestedByMeAt?: string | null;
  checks: Check[];
  /** "unknown" means GitHub is still working it out. */
  mergeable: "yes" | "conflict" | "unknown";
  /** Best known time of the latest push. */
  lastPushAt: string | null;
  /** Issues this PR closes when merged. */
  closesIssues: LinkedItem[];
}

export interface IssueDetails {
  /** PRs that say they will close this issue. */
  linkedPullRequests: LinkedItem[];
  /** When the issue was assigned to me. */
  assignedToMeAt: string | null;
}

export interface WorkItem {
  /** "owner/repo#12" */
  id: string;
  repo: Repo;
  number: number;
  title: string;
  url: string;
  body: string;
  state: "open" | "closed" | "merged";
  author: Person;
  assignees: Person[];
  /** Why this item is in my list. */
  myRoles: MyRole[];
  /** Someone wrote @me in the body or a comment. */
  mentionsMe: boolean;
  /** I wrote this, and GitHub says I own the repo or was invited to it as a collaborator. */
  isInsider: boolean;
  labels: string[];
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  mergedAt: string | null;
  /** Login of whoever closed or merged it. Missing or null when we do not know. */
  closedBy?: string | null;
  /** Oldest first. Conversation comments only, not reviews or threads. */
  comments: Comment[];
  /** Exactly one of `pr` and `issue` is set. */
  pr: PullRequestDetails | null;
  issue: IssueDetails | null;
  /**
   * "light": only the list fields were fetched, so comments and details are
   * empty. Used for closed and merged items. "partial": some details failed.
   */
  detail: "full" | "partial" | "light";
  /** Set when GitHub did not send the details, so these are the ones read at this time. */
  staleSince?: string;
}

// ---------- What the server sends to the browser ----------

export interface WorkData {
  me: { login: string; avatarUrl: string | null };
  items: WorkItem[];
  fetchedAt: string;
  /** Plain sentences saying what is missing, if GitHub partly failed. */
  warnings: string[];
  /** Days to wait before following up, by repo full name in lower case. Missing means 7. */
  followUpDays: Record<string, number>;
}

export type WorkResponse =
  | { ok: true; data: WorkData }
  | {
      ok: false;
      error: "signed-out" | "rate-limited" | "github-down";
      /** When a rate limit ends. */
      retryAt?: string;
    };

// ---------- Rules ----------

export type RuleId =
  | "stale-warning"
  | "issue-at-risk"
  | "deadline-close"
  | "changes-requested"
  | "unresolved-threads"
  | "maintainer-question"
  | "cla-needed"
  | "checks-failing"
  | "re-request-review"
  | "merge-conflict"
  | "unclear-comment"
  | "start-assigned"
  | "draft-idle"
  | "label-missing"
  | "follow-up";

export type Label = "Reply" | "Fix" | "Start" | "Follow up" | "Take a look";

/** Lanes that ask me to act. */
export type ActionLane = "do-now" | "do-soon";

/** What someone wrote, shortened. */
export interface Quote {
  /** A login, without the "@". */
  by: string;
  text: string;
}

export interface Reason {
  rule: RuleId;
  lane: ActionLane;
  label: Label;
  /** The task as a short order, such as "Reply to @maya". This is what people see first. */
  action: string;
  /** What happened, in one everyday sentence. May quote a comment. */
  text: string;
  /** The comment behind it, with room for more words than `text`. */
  quote: Quote | null;
  /** Answers "Why is this here?" */
  why: string;
  /** How to do it, one step each. */
  steps: string[];
  /** The exact comment, review, checks tab or conflict. */
  url: string;
  /** Button text, such as "Open comment". */
  linkText: string;
  /** When this started needing me. */
  since: string;
}

export interface Verdict {
  itemId: string;
  /** Every item is in exactly one state. */
  state: "your-turn" | "their-turn" | "finished";
  /** "none": shown in My work only. */
  lane: ActionLane | "waiting" | "none";
  /** Highest priority first. Empty unless state is "your-turn". */
  reasons: Reason[];
  /** The label of reasons[0], or null. */
  label: Label | null;
  /** When the current state began. */
  since: string;
  /** Who moves next when it is not me, such as "@sam" or "a maintainer". */
  nextActor: string | null;
  /** One sentence saying what we are waiting for. null when it is my turn. */
  waitingFor: string | null;
  /** Something is missing or GitHub is still computing it: show "Checking…". */
  isChecking: boolean;
  /** No activity from anyone for 14 days. */
  isStale: boolean;
}

export interface RuleContext {
  me: string;
  /** The current time, passed in so results are predictable. */
  now: string;
  followUpDays: Record<string, number>;
  /** Joined programs, used by deadline-close and label-missing. */
  programs: Program[];
  /** Manual program choices, by item id. */
  programOverrides: ProgramOverrides;
}

/** One piece of work: usually one item, or a PR plus the issues it closes. */
export interface Card {
  /** The id of `main`. */
  id: string;
  /** The PR if there is one, otherwise the issue. */
  main: WorkItem;
  related: WorkItem[];
  /** The combined verdict. `reasons` covers every item on the card. */
  verdict: Verdict;
}

// ---------- Programs ----------

export interface ProgramLevel {
  name: string;
  /** Case-insensitive regular expression, tested against each label. */
  pattern: string;
  /** Points on a regular project. May be negative. */
  points: number;
  /** Points on a project listed in `industryProjects`. Defaults to `points`. */
  industryPoints?: number;
}

export interface Program {
  id: string;
  name: string;
  shortName: string;
  url: string;
  /** Where the scoring rules were read. */
  rulesUrl: string;
  /** Both days are included. "YYYY-MM-DD" in `timeZone`. */
  startDate: string;
  endDate: string;
  /** IANA name, such as "Asia/Kolkata". */
  timeZone: string;
  /** Case-insensitive regular expression for the program's own label. */
  labelPattern: string;
  /** Without the program label a merged PR earns 0 points. */
  labelRequired: boolean;
  levels: ProgramLevel[];
  /** Merged PRs needed for the certificate, or null. */
  certificateTarget: number | null;
  /** "owner/name" */
  projects: string[];
  industryProjects: string[];
  /** Anything the user should know, in plain sentences. */
  notes: string[];
  /** "YYYY-MM-DD" when a person last checked the rules. */
  rulesCheckedOn: string;
}

/** programId -> item id -> forced in or out. */
export type ProgramOverrides = Record<string, Record<string, "include" | "exclude">>;

export interface ProgramEntry {
  item: WorkItem;
  /** "counts": merged in season. "open": could still count. */
  status: "counts" | "open" | "outside-season" | "closed";
  /** Level found on the PR's own labels, or null. */
  level: string | null;
  /** What it earns today. */
  points: number;
  /** What it would earn if merged and labelled correctly, or null if unknown. */
  possiblePoints: number | null;
  /** Plain sentences, such as "Ask a maintainer to add the SWoC27 label." */
  warnings: string[];
  isManual: boolean;
}

export interface ProgramProgress {
  program: Program;
  entries: ProgramEntry[];
  mergedCount: number;
  points: number;
  /** Merges still needed for the certificate, or null. */
  certificateRemaining: number | null;
  phase: "upcoming" | "running" | "ended";
  /** Whole days until it starts (upcoming) or ends (running). */
  daysLeft: number;
}

// ---------- Progress ----------

export type Progress =
  | "draft"
  | "in-review"
  | "changes-requested"
  | "approved"
  | "assigned"
  | "not-assigned"
  | "pr-linked"
  | "merged"
  | "closed";

// ---------- Preferences ----------

/** Until a date, or until there is new activity on the item. */
export type Snooze = { until: string } | { untilChangeSince: string };

/** Personal: my own repos, and other people's where I am a collaborator. See lib/projects. */
export type ProjectKind = "open-source" | "personal";

/** Which projects the screens show. */
export type ProjectScope = ProjectKind | "all";

/** What the user chose for one project. Anything missing is decided by the app. */
export interface ProjectChoice {
  color?: ColorName;
  kind?: ProjectKind;
}

export interface Preferences {
  joinedPrograms: string[];
  programOverrides: ProgramOverrides;
  /** By card id. */
  snoozes: Record<string, Snooze>;
  /** "No action needed from me": card id -> the item's updatedAt when it was hidden. */
  notMyTurn: Record<string, string>;
  /** Days to wait before following up, by repo in lower case. Overrides the repo's median. */
  followUpDays: Record<string, number>;
  /** Item id -> how many follow-up messages were copied. */
  followUpsSent: Record<string, number>;
  /** By repo in lower case. */
  projects: Record<string, ProjectChoice>;
  projectScope: ProjectScope;
  /** When News was last seen. */
  lastVisitAt: string | null;
}
