import type { ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSearch,
  Gavel,
  Shield,
  ShieldAlert,
  Stamp,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { Deadline, OutcomeKey, QueueState, Role } from "@/lib/types";
import { cn, copyText, daysLabel, formatDate } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Queue state                                                                */
/* -------------------------------------------------------------------------- */

export const QUEUE_META: Record<QueueState, { label: string; short: string; tone: BadgeProps["tone"]; Icon: typeof FileSearch }> = {
  review_proof: { label: "Proof to review", short: "Review", tone: "info", Icon: FileSearch },
  awaiting_approval: { label: "Awaiting approval", short: "Approval", tone: "warn", Icon: Stamp },
  awaiting_holder: { label: "Waiting on holder", short: "Holder", tone: "neutral", Icon: Clock },
  decided: { label: "Decided · money still held", short: "Decided", tone: "neutral", Icon: Gavel },
  escalated: { label: "Escalated to police", short: "Escalated", tone: "warn", Icon: ShieldAlert },
  resolved: { label: "Resolved", short: "Resolved", tone: "ok", Icon: CheckCircle2 },
};

export function QueueBadge({ state, className }: { state: QueueState; className?: string }) {
  const meta = QUEUE_META[state] ?? QUEUE_META.awaiting_holder;
  const Icon = meta.Icon;
  return (
    <Badge tone={meta.tone} className={className}>
      <Icon className="h-3 w-3" aria-hidden />
      {meta.label}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Outcomes                                                                   */
/* -------------------------------------------------------------------------- */

export const OUTCOME_META: Record<OutcomeKey, { label: string; tone: BadgeProps["tone"]; Icon: typeof CheckCircle2 }> = {
  release: { label: "Release in full", tone: "ok", Icon: CheckCircle2 },
  partial_release: { label: "Partial release", tone: "ok", Icon: CheckCircle2 },
  continue_hold: { label: "Continue hold", tone: "warn", Icon: Clock },
  escalate: { label: "Escalate to police", tone: "warn", Icon: ShieldAlert },
};

export function OutcomeBadge({ outcome, className }: { outcome: OutcomeKey; className?: string }) {
  const meta = OUTCOME_META[outcome] ?? OUTCOME_META.continue_hold;
  const Icon = meta.Icon;
  return (
    <Badge tone={meta.tone} className={className}>
      <Icon className="h-3 w-3" aria-hidden />
      {meta.label}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Roles                                                                      */
/* -------------------------------------------------------------------------- */

export const ROLE_LABEL: Record<Role, string> = {
  holder: "Account holder",
  analyst: "Bank analyst",
  approver: "Bank approver",
  police: "Police liaison",
};

export function RoleBadge({ role, className }: { role: string; className?: string }) {
  const Icon = role === "police" ? Shield : role === "approver" ? Stamp : FileSearch;
  return (
    <Badge tone="outline" className={cn("gap-1.5", className)}>
      <Icon className="h-3 w-3" aria-hidden />
      {ROLE_LABEL[role as Role] ?? role}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Deadlines                                                                  */
/* -------------------------------------------------------------------------- */

export const DEADLINE_LABEL: Record<string, string> = {
  response: "Holder reply",
  decision: "Bank decision",
  max_hold: "Max hold",
};

export function DeadlineBadge({ deadline, className }: { deadline: Deadline; className?: string }) {
  const tone: BadgeProps["tone"] =
    deadline.status === "completed"
      ? "ok"
      : deadline.status === "overdue"
        ? "danger"
        : deadline.status === "due_soon"
          ? "warn"
          : "neutral";
  const Icon = deadline.status === "completed" ? Check : deadline.status === "overdue" ? AlertTriangle : Clock;
  const text =
    deadline.status === "completed"
      ? "Done"
      : deadline.status === "overdue"
        ? daysLabel(deadline)
        : deadline.status === "due_soon"
          ? daysLabel(deadline)
          : formatDate(deadline.due_at);
  return (
    <Badge tone={tone} className={className}>
      <Icon className="h-3 w-3" aria-hidden />
      {text}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Small utilities                                                            */
/* -------------------------------------------------------------------------- */

export function CopyHash({
  value,
  label,
  className,
  display,
}: {
  value: string;
  label?: string;
  className?: string;
  display?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void copyText(value);
      }}
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded px-1 py-0.5 text-left font-mono text-[11.5px] text-muted transition-colors hover:bg-raised hover:text-ink",
        className,
      )}
      title={label ? `${label}: ${value}` : `Copy ${value}`}
      aria-label={label ? `Copy ${label}` : `Copy ${value}`}
    >
      <span className="truncate">{display ?? value}</span>
      <Copy className="h-3 w-3 shrink-0" aria-hidden />
    </button>
  );
}

export function MetaItem({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="label-caps text-[10.5px]">{label}</dt>
      <dd className="mt-0.5 text-[13px] leading-snug text-ink">{children}</dd>
    </div>
  );
}

export function SectionTitle({
  title,
  hint,
  action,
  id,
  className,
}: {
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-1", className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {hint ? <p className="mt-0.5 max-w-[72ch] text-[12.5px] leading-relaxed text-muted">{hint}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
