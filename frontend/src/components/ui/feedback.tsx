import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2" role="status" aria-live="polite">
      <Loader2 className={cn("h-4 w-4 animate-spin", className)} aria-hidden />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
  compact,
}: {
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-raised/60 px-5 text-center",
        compact ? "py-6" : "py-10",
        className,
      )}
    >
      {icon ? <div className="mb-2.5 text-muted" aria-hidden>{icon}</div> : null}
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      {body ? <div className="mt-1 max-w-md text-[13px] leading-relaxed text-muted">{body}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorPanel({
  title,
  body,
  onRetry,
  retryLabel = "Try again",
  className,
}: {
  title: string;
  body?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("rounded-lg border border-danger/30 bg-danger-soft px-4 py-4 sm:px-5", className)}>
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      {body ? <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted">{body}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex h-8 items-center rounded-md border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-raised"
        >
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
