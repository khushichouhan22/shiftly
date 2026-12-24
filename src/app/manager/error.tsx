"use client";

import { useEffect } from "react";
import { BracketHeadline, Button, Card } from "@/components/ui";

export default function ManagerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70dvh] w-full items-center justify-center">
      <Card tone="paper" padding="lg" className="w-full max-w-md rounded-card text-center">
        <BracketHeadline size="h2" as="h1">
          {"Something went [wrong]"}
        </BracketHeadline>
        <p className="mt-2 text-sm font-medium text-ink-soft">
          We could not load the manager view right now. Please try again.
        </p>
        <div className="mt-6 flex justify-center">
          <Button type="button" variant="ink" onClick={() => reset()}>
            Try again
          </Button>
        </div>
      </Card>
    </main>
  );
}
