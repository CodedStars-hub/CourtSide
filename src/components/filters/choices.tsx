import type { FilterOption } from "@/lib/filters";

export const groupTitle = "mb-1 text-sm font-semibold";

interface ChoiceProps {
  type: "checkbox" | "radio";
  name?: string;
  label: string;
  /** Leave out when a number makes no sense, as for "Any time". */
  count?: number;
  checked: boolean;
  isIndented?: boolean;
  onChange: (checked: boolean) => void;
}

/** One line: a box, words, and how many results it gives. */
export function Choice({ type, name, label, count, checked, isIndented, onChange }: ChoiceProps) {
  // A chosen option stays usable at 0, so it can be switched off again.
  const isDisabled = count === 0 && !checked;
  return (
    <label
      className={`flex min-h-11 items-center gap-2 text-sm sm:min-h-8 ${isIndented ? "pl-5" : ""} ${
        isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      }`}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        disabled={isDisabled}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 shrink-0 accent-court"
      />
      <span className="min-w-0 wrap-anywhere">{label}</span>
      {count !== undefined && <span className="text-muted tabular-nums">{count}</span>}
    </label>
  );
}

interface CheckboxGroupProps<Value extends string> {
  title: string;
  options: FilterOption<Value>[];
  chosen: Value[];
  onChange: (chosen: Value[]) => void;
  /** Scrolls inside its own box, and stays in one column. */
  isLong?: boolean;
  isIndented?: (value: Value) => boolean;
  emptyText?: string;
  /** Shown above the choices. */
  children?: React.ReactNode;
}

export function CheckboxGroup<Value extends string>({
  title,
  options,
  chosen,
  onChange,
  isLong = false,
  isIndented,
  emptyText,
  children,
}: CheckboxGroupProps<Value>) {
  if (options.length === 0 && !emptyText) return null;
  return (
    <fieldset className="min-w-0">
      <legend className={groupTitle}>{title}</legend>
      {children}
      <div
        className={
          isLong ? "max-h-44 overflow-y-auto pl-1" : "grid grid-cols-2 gap-x-3 sm:grid-cols-1"
        }
      >
        {options.map(({ value, label, count }) => (
          <Choice
            key={value}
            type="checkbox"
            label={label}
            count={count}
            checked={chosen.includes(value)}
            isIndented={isIndented?.(value)}
            onChange={(isChosen) =>
              onChange(isChosen ? [...chosen, value] : chosen.filter((other) => other !== value))
            }
          />
        ))}
        {options.length === 0 && <p className="py-2 text-sm text-muted">{emptyText}</p>}
      </div>
    </fieldset>
  );
}
