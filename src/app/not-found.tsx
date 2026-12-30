import Link from "next/link";
import { Message } from "@/components/ui/message";
import { buttonStyles } from "@/components/ui/styles";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <Message
        title="This page does not exist"
        action={
          <Link href="/" className={buttonStyles.primary}>
            Go to the start page
          </Link>
        }
      >
        The link may be old or mistyped.
      </Message>
    </main>
  );
}
