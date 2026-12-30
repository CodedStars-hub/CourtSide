import { pageTitle } from "@/components/ui/styles";

/** The frame every screen shares: the same edges, title and spacing. */
export function Page({
  title,
  intro,
  aside,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  /** Beside the title, such as a search box. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[104rem] px-5 pt-9 pb-20 sm:px-8 md:pt-13 xl:px-16">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 tabIndex={-1} className={`outline-none ${pageTitle}`}>
            {title}
          </h1>
          {intro && <p className="mt-3 max-w-2xl text-lg text-muted">{intro}</p>}
        </div>
        {aside}
      </div>
      {children}
    </div>
  );
}
