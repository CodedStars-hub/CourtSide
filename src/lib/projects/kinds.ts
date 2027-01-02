import type { Preferences, ProjectKind, ProjectScope, Repo, WorkItem } from "@/lib/types";

/**
 * Open source means other people decide what gets merged. So my own repos are personal, and so
 * are a friend's repos where I am a collaborator, such as a team project. Repos of an
 * organization count as open source, also for its members. The user can change any of them.
 */
export function kindFinder(
  items: WorkItem[],
  choices: Preferences["projects"],
): (repo: Repo) => ProjectKind {
  const personal = new Set(
    items
      .filter(({ repo, isInsider }) => repo.isMine || (isInsider && !repo.isOrg))
      .map(({ repo }) => repo.fullName.toLowerCase()),
  );
  return (repo) => {
    const key = repo.fullName.toLowerCase();
    return choices[key]?.kind ?? (personal.has(key) ? "personal" : "open-source");
  };
}

export function isInScope(kind: ProjectKind, scope: ProjectScope): boolean {
  return scope === "all" || scope === kind;
}
