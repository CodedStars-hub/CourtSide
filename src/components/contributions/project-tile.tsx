"use client";

import { useState } from "react";
import type { Repo } from "@/lib/types";
import { projectColor } from "@/lib/stages/project-color";

/** The project's picture on GitHub, or its first letter. */
export function ProjectTile({ repo, isOnColor = false }: { repo: Repo; isOnColor?: boolean }) {
  const [hasFailed, setHasFailed] = useState(false);
  return (
    <span
      aria-hidden="true"
      className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[0.9rem] text-xl font-bold text-white uppercase"
      style={{ background: isOnColor ? "rgb(255 255 255 / 0.18)" : projectColor(repo.fullName) }}
    >
      {repo.avatarUrl && !hasFailed ? (
        // Small pictures straight from GitHub: resizing them on our server gains nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={repo.avatarUrl}
          alt=""
          width={48}
          height={48}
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
