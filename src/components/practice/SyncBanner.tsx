import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SyncStatus } from "@/components/hooks/useAnswerSync";

interface Props {
  status: SyncStatus;
  sessionExpired?: boolean;
  onRetry: () => void;
  className?: string;
}

export function SyncBanner({ status, sessionExpired = false, onRetry, className }: Props) {
  return (
    <div aria-live="polite" className={cn("min-h-8 text-center text-sm", className)}>
      {status === "pending" ? <p className="text-muted-foreground">Saving…</p> : null}
      {status === "saved" ? <p className="text-success">Saved</p> : null}
      {status === "failed" ? (
        <p className="text-destructive flex flex-wrap items-center justify-center gap-2">
          <span>{sessionExpired ? "Not saved — session expired" : "Not saved"}</span>
          {sessionExpired ? (
            <a href="/auth/signin" className="hover:text-foreground underline">
              Sign in again
            </a>
          ) : (
            <Button type="button" size="sm" variant="outline" onClick={onRetry}>
              Retry
            </Button>
          )}
        </p>
      ) : null}
    </div>
  );
}
