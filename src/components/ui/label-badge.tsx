import type { Label } from "@/lib/types";
import { Icon, type IconName } from "./icon";

const looks: Record<Label, { icon: IconName; className: string }> = {
  Reply: { icon: "reply", className: "bg-reply-soft text-reply" },
  Fix: { icon: "fix", className: "bg-fix-soft text-fix" },
  Start: { icon: "start", className: "bg-start-soft text-start" },
  "Follow up": { icon: "follow-up", className: "bg-follow-soft text-follow" },
  "Take a look": { icon: "look", className: "bg-look-soft text-look" },
};

/** Icon, color and word together, so meaning never depends on color alone. */
export function LabelBadge({ label }: { label: Label }) {
  const { icon, className } = looks[label];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold ${className}`}
    >
      <Icon name={icon} />
      {label}
    </span>
  );
}
