"use client";

import { createContext, useContext } from "react";
import type { ColorName } from "@/config/project-colors";
import { colorValue, usualColor } from "@/lib/projects/colors";

/** Each project's color, by repo in lower case. Empty on the start page, which has no user. */
const ProjectColors = createContext<Map<string, ColorName>>(new Map());

export const ProjectColorsProvider = ProjectColors.Provider;

/** Gives a function that turns "owner/repo" into the color the user sees for it everywhere. */
export function useProjectColor(): (fullName: string) => string {
  const colors = useContext(ProjectColors);
  return (fullName) => colorValue(colors.get(fullName.toLowerCase()) ?? usualColor(fullName));
}
