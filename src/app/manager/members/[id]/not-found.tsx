import Link from "next/link";
import { BracketHeadline, Card, GameObject, ThemeColor } from "@/components/ui";

export default function MemberNotFound() {
  return (
    <main className="flex min-h-[65dvh] w-full items-center justify-center">
      <ThemeColor color="cream" />
      <Card
        tone="paper"
        padding="lg"
        className="flex max-w-md flex-col items-center gap-4 rounded-card text-center"
      >
        <GameObject name="bubble" size={72} />
        <BracketHeadline size="h2">
          {"[Missing] team member"}
        </BracketHeadline>
        <p className="text-sm font-medium text-ink-soft">
          We can&apos;t find that team member. They may belong to another team
          or no longer exist.
        </p>
        <Link
          href="/manager"
          className="inline-flex min-h-11 items-center rounded-pill bg-ink px-6 text-sm font-extrabold text-cream transition-transform duration-300 ease-spring active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
        >
          Back to team dashboard
        </Link>
      </Card>
    </main>
  );
}
