/** The one bright mark in the app: "this is yours". The ring keeps it visible on white. */
export function Ball({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-3 rounded-full bg-ball ring-1 ring-black/70 ${className}`}
    />
  );
}
