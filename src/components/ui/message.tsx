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
      className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-prose text-muted">{children}</div>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
