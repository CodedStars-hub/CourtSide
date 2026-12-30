import type { Impact, RepoCount } from "@/lib/impact";

/** Every organization with its repos, most merges first. */
export function OrganizationList({ byOrg }: { byOrg: Impact["byOrg"] }) {
  return (
    <ul className="divide-y divide-line">
      {byOrg.map(({ owner, count, repos }) => (
        <li key={owner} className="py-4 first:pt-0 last:pb-0">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="min-w-0 font-semibold wrap-anywhere">{owner}</h3>
            <span className="font-semibold tabular-nums">
              {count} <span className="sr-only">merged in total</span>
            </span>
          </div>
          <RepoList repos={repos} />
        </li>
      ))}
    </ul>
  );
}

export function RepoList({ repos }: { repos: RepoCount[] }) {
  return (
    <ul className="mt-1 text-sm text-muted">
      {repos.map(({ fullName, count }) => (
        <li key={fullName} className="flex items-baseline justify-between gap-4 py-1">
          <a
            href={`https://github.com/${fullName}`}
            className="min-w-0 underline decoration-line-strong underline-offset-4 wrap-anywhere hover:text-ink"
          >
            {fullName}
          </a>
          <span className="tabular-nums">
            {count} <span className="sr-only">merged</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
