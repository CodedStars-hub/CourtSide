import { JourneyPath } from "@/components/contributions/journey-path";
import { stageText } from "@/components/contributions/paths";
import { ProjectTile } from "@/components/contributions/project-tile";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import { demoWork } from "@/fixtures/demo";
import { buildCards } from "@/lib/rules";
import { colorValue, usualColor } from "@/lib/projects/colors";
import { getContributions, stageNames, type Contribution } from "@/lib/stages/stages";

const SHOWN = [
  "example-labs/flashkv#6",
  "example-tools/logpretty#35",
  "example-studio/pixelgrid#22",
];

/** The start page picture: three cards from the demo, running off the edge of the screen. */
export function ExampleCards({ now }: { now: string }) {
  const data = demoWork(now);
  const cards = buildCards(data.items, {
    me: data.me.login,
    now,
    followUpDays: data.followUpDays,
    programs: [],
    programOverrides: {},
  });
  const contributions = getContributions(cards, { snoozes: {}, notMyTurn: {} }, now);
  const examples = SHOWN.flatMap((id) => contributions.find((c) => c.id === id) ?? []);

  return (
    <div
      role="img"
      aria-label="Example cards. Each one shows a project, how far the work has come and the next step."
      className="flex w-max items-start gap-5.5"
    >
      {examples.map((contribution) => (
        <ExampleCard key={contribution.id} contribution={contribution} />
      ))}
    </div>
  );
}

/** Looks like ContributionCard, but nothing on it can be pressed. */
function ExampleCard({ contribution: { card, stage, next } }: { contribution: Contribution }) {
  const { repo, title } = card.main;
  return (
    <div className="flex w-76 flex-col overflow-hidden rounded-[1.75rem] bg-surface even:mt-20 sm:w-84">
      <div
        className="min-h-46 p-6 pb-7 text-on-project"
        style={{ background: colorValue(usualColor(repo.fullName)) }}
      >
        <div className="flex items-center gap-3.5">
          <ProjectTile repo={repo} isOnColor />
          <p className="truncate text-[1.0625rem] font-semibold">{repo.name}</p>
        </div>
        <p className="mt-5 font-display text-[1.375rem] tracking-[-0.02em]">{title}</p>
      </div>
      <div className="relative p-6 pt-6.5">
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-page" />
        <span className="absolute -top-3 -right-3 size-6 rounded-full bg-page" />
        <JourneyPath card={card} stage={stage} />
        {stage && (
          <p className={`mt-9 text-[0.9375rem] font-semibold ${stageText[stage]}`}>
            {stageNames[stage]}
          </p>
        )}
        <p className="mt-1 text-[1.1875rem] font-semibold tracking-[-0.01em]">{next}</p>
        <span
          className={`mt-4 min-h-13! w-full ${stage === "turn" ? buttonStyles.primary : buttonStyles.secondary}`}
        >
          {card.verdict.reasons[0]?.linkText ?? "View on GitHub"}
          <Icon name="external" className="size-4.5" />
        </span>
      </div>
    </div>
  );
}
