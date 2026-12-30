import { Icon, type IconName } from "@/components/ui/icon";
import type { NewsItem } from "@/lib/rules/news";
import { timeAgo } from "./time";

const icons: Record<NewsItem["kind"], IconName> = {
  merged: "merge",
  approved: "check",
  closed: "close",
};

export function NewsRow({ news, now }: { news: NewsItem; now: string }) {
  return (
    <div className="flex gap-3 px-4 py-2">
      <Icon name={icons[news.kind]} className="mt-3 size-4 text-muted" />
      <p className="min-w-0 text-sm wrap-anywhere">
        <a
          href={news.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block py-2 font-medium underline-offset-4 hover:underline"
        >
          {news.text}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        <span className="text-muted">
          {news.itemId} · {timeAgo(news.at, now)}
        </span>
      </p>
    </div>
  );
}
