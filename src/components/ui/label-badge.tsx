import type { Label } from "@/lib/types";
import { Icon, type IconName } from "./icon";

const looks: Record<Label, { icon: IconName; className: string }> = {
  Reply: { icon: "reply", className: "text-reply" },
  Fix: { icon: "fix", className: "text-fix" },
  Start: { icon: "start", className: "text-start" },
  "Follow up": { icon: "follow-up", className: "text-follow" },
  "Take a look": { icon: "look", className: "text-look" },
};

/** Icon, color and word together, so meaning never depends on color alone. */
export function LabelBadge({ label }: { label: Label }) {
  const { icon, className } = looks[label];
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium ${className}`}>
      <Icon name={icon} />
      {label}
    </span>
  );
}
