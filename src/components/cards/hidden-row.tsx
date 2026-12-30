import { buttonStyles } from "@/components/ui/styles";
import type { Card } from "@/lib/types";

/** A card the user put away. Deliberately plain, so it does not ask for attention. */
export function HiddenRow({
  card,
  text,
  onBringBack,
}: {
  card: Card;
  /** When it comes back. */
  text: string;
  onBringBack: () => void;
}) {
  const { main } = card;
  const name = `${main.repo.fullName} #${main.number}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-sm">
      <div className="min-w-0 flex-1 basis-60 wrap-anywhere">
        <p>
          <span className="font-semibold">{name}</span>{" "}
          <span className="text-muted">{main.title}</span>
        </p>
        <p className="text-muted">{text}</p>
      </div>
      <button type="button" onClick={onBringBack} className={buttonStyles.quiet}>
        Bring back<span className="sr-only"> {name}</span>
      </button>
    </div>
  );
}
