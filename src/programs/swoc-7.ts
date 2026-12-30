import type { Program } from "@/lib/types";
import projects from "./swoc-7-projects.json";

export const swoc7: Program = {
  id: "swoc-7",
  name: "Social Winter of Code Season 7",
  shortName: "SWoC27",
  url: "https://swoc.in",
  rulesUrl: "https://swoc.in/tour",
  startDate: "2027-01-01",
  endDate: "2027-03-30",
  timeZone: "Asia/Kolkata",
  labelPattern: "swoc",
  labelRequired: true,
  levels: [
    { name: "Easy", pattern: "\\beasy\\b|level[ _:-]*1\\b", points: 20 },
    { name: "Medium", pattern: "\\bmedium\\b|level[ _:-]*2\\b", points: 30 },
    { name: "Hard", pattern: "\\bhard\\b|level[ _:-]*3\\b", points: 40 },
    // These three are for industry projects only, and lose points anywhere else.
    // "beginner-friendly" is an ordinary GitHub label, not a level.
    {
      name: "Beginner",
      pattern: "\\bbeginner\\b(?![ _-]*friendly)",
      points: -50,
      industryPoints: 50,
    },
    { name: "Intermediate", pattern: "\\bintermediate\\b", points: -150, industryPoints: 150 },
    { name: "Advanced", pattern: "\\badvanced\\b", points: -200, industryPoints: 200 },
  ],
  certificateTarget: 2,
  projects,
  industryProjects: ["quoppagames/escape.quoppa.xyz"],
  notes: [
    "SWoC does not say which time zone it uses. We assume India time.",
    "The two merged PRs needed for a certificate are not confirmed on swoc.in.",
    "Beginner, Intermediate and Advanced labels are for industry projects only. On any other project they take points away.",
  ],
  rulesCheckedOn: "2026-12-30",
};
