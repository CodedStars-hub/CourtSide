"use client";

import { useState } from "react";
import { useProjectColor } from "@/components/app/project-colors";
import type { Repo } from "@/lib/types";

/** The project's picture on GitHub, or its first letter. */
export function ProjectTile({
  repo,
  isOnColor = false,
  isSmall = false,
}: {
  repo: Repo;
  isOnColor?: boolean;
  isSmall?: boolean;
}) {
  const colorOf = useProjectColor();
  const [hasFailed, setHasFailed] = useState(false);
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center overflow-hidden font-bold text-on-project uppercase ${isSmall ? "size-9 rounded-[0.7rem] text-base" : "size-12 rounded-[0.9rem] text-xl"}`}
      style={{ background: isOnColor ? "rgb(255 255 255 / 0.5)" : colorOf(repo.fullName) }}
    >
      {repo.avatarUrl && !hasFailed ? (
        // Small pictures straight from GitHub: resizing them on our server gains nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={repo.avatarUrl}
          alt=""
          width={48}
          height={48}
          className="size-full object-cover"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setHasFailed(true)}
        />
      ) : (
        repo.name[0]
      )}
    </span>
  );
}
