/** One layout for every empty, error and "nothing here" state. */
export function Message({
  title,
  children,
  action,
  isAlert = false,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  isAlert?: boolean;
}) {
  return (
    <div
      role={isAlert ? "alert" : undefined}
      className="border-y border-line px-4 py-16 text-center sm:py-20"
    >
      <h2 className="font-display text-xl">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
