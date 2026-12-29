import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  Gavel,
  KeyRound,
  Lock,
  MessageSquare,
  ScrollText,
  Settings2,
  Shield,
  Undo2,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { CopyHash, ROLE_LABEL, RoleBadge } from "@/components/console/shared";
import type { AuditEntry, Role } from "@/lib/types";
import { cn, formatDateTime, relativeTime, titleCase } from "@/lib/utils";

export const ACTION_META: Record<string, { label: string; tone: BadgeProps["tone"]; Icon: typeof ScrollText }> = {
  "auth.login": { label: "Signed in", tone: "neutral", Icon: KeyRound },
  "case.created": { label: "Case opened", tone: "neutral", Icon: ScrollText },
  "document.uploaded": { label: "Document uploaded", tone: "info", Icon: FileUp },
  "hold.placed": { label: "Hold placed", tone: "info", Icon: Lock },
  "hold.released": { label: "Hold released", tone: "ok", Icon: CheckCircle2 },
  "hold.partially_released": { label: "Hold partly released", tone: "ok", Icon: CheckCircle2 },
  "recommendation.submitted": { label: "Recommendation submitted", tone: "info", Icon: ClipboardCheck },
  "recommendation.approved": { label: "Recommendation approved", tone: "ok", Icon: Gavel },
  "recommendation.rejected": { label: "Recommendation returned", tone: "danger", Icon: Undo2 },
  "recommendation.withdrawn": { label: "Recommendation withdrawn", tone: "neutral", Icon: Undo2 },
  "comment.added": { label: "Comment added", tone: "outline", Icon: MessageSquare },
  "police.direction": { label: "Police direction", tone: "warn", Icon: Shield },
  "policy.updated": { label: "Deadline policy updated", tone: "info", Icon: Settings2 },
  "policy.initialised": { label: "Deadline policy set", tone: "neutral", Icon: Settings2 },
};

export function actionMeta(action: string): { label: string; tone: BadgeProps["tone"]; Icon: typeof ScrollText } {
  return ACTION_META[action] ?? { label: titleCase(action.replace(/\./g, " ")), tone: "neutral", Icon: ScrollText };
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function MetadataView({ metadata }: { metadata: Record<string, unknown> }) {
  const entries = Object.entries(metadata ?? {});
  if (entries.length === 0) return <p className="text-[12.5px] text-faint">No extra details were recorded for this entry.</p>;
  return (
    <div className="space-y-3">
      {entries.map(([k, v]) => {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          const inner = Object.entries(v as Record<string, unknown>);
          return (
            <div key={k}>
              <p className="font-mono text-[11px] font-semibold text-muted">{k}</p>
              <dl className="mt-1 grid gap-x-4 gap-y-1 rounded-md border border-line bg-surface px-3 py-2 text-[11.5px] sm:grid-cols-[minmax(110px,auto)_minmax(0,1fr)]">
                {inner.map(([ik, iv]) => (
                  <div key={ik} className="contents">
                    <dt className="font-mono text-muted">{ik}</dt>
                    <dd className="break-all font-mono text-ink">{formatValue(iv)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        }
        return (
          <div key={k} className="grid gap-x-4 gap-y-0.5 text-[12px] sm:grid-cols-[132px_minmax(0,1fr)]">
            <span className="font-mono text-[11.5px] text-muted">{k}</span>
            <span className="break-words font-mono text-[11.5px] text-ink">{formatValue(v)}</span>
          </div>
        );
      })}
    </div>
  );
}

function ChainLink({ entry }: { entry: AuditEntry }) {
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted">
      <span className="label-caps text-[10px]">Chain</span>
      <CopyHash value={entry.prev_hash} label="Previous hash" display={entry.prev_hash.slice(0, 8)} />
      <ArrowRight className="h-3 w-3 shrink-0 text-faint" aria-hidden />
      <CopyHash value={entry.entry_hash} label="Entry hash" display={entry.entry_hash.slice(0, 8)} className="text-ink" />
      <span className="text-faint">hash of the previous entry → this entry</span>
    </div>
  );
}

export function AuditList({
  entries,
  showCase = false,
}: {
  entries: AuditEntry[];
  showCase?: boolean;
}) {
  const [open, setOpen] = useState<Set<number>>(() => new Set());

  // Collapse everything when the underlying list changes scope (for example after filtering).
  useEffect(() => {
    setOpen(new Set());
  }, [entries]);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<ScrollText className="h-5 w-5" />}
        title="No audit entries match"
        body="Every change to a case, a hold, a recommendation, a decision or the deadline policy is appended here. Try clearing the filters."
      />
    );
  }

  const toggle = (id: number) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <ol className="space-y-2">
      {entries.map((entry) => {
        const meta = actionMeta(entry.action);
        const Icon = meta.Icon;
        const expanded = open.has(entry.id);
        const regionId = `audit-meta-${entry.id}`;
        const actorName = entry.actor_name ?? "System";
        const roleText = entry.actor_role ? (ROLE_LABEL[entry.actor_role as Role] ?? titleCase(entry.actor_role)) : "System";
        return (
          <li key={entry.id} className="card overflow-hidden">
            <div className="flex flex-col gap-2 p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <Badge tone={meta.tone} className="px-1.5 py-0 text-[10.5px]">
                  <Icon className="h-3 w-3" aria-hidden />
                  {meta.label}
                </Badge>
                <span className="text-[12.5px] text-muted">
                  <span className="font-medium text-ink">{actorName}</span>
                  {entry.actor_role ? ` · ${roleText}` : ""}
                </span>
                {showCase ? (
                  entry.case_id ? (
                    <Link
                      to={`/console/cases/${entry.case_id}?tab=audit`}
                      className="rounded bg-raised px-1.5 py-0.5 font-mono text-[11px] text-link hover:underline"
                    >
                      {entry.case_id}
                    </Link>
                  ) : (
                    <span className="rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">Organisation-wide</span>
                  )
                ) : null}
                <span className="ml-auto whitespace-nowrap text-[11.5px] text-muted tnum" title={formatDateTime(entry.created_at)}>
                  {relativeTime(entry.created_at)}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-[12px] text-muted">
                  <span className="font-mono text-[11.5px] text-muted">
                    {entry.entity_type}
                    {entry.entity_id ? `:${entry.entity_id}` : ""}
                  </span>
                  <span className="mx-1.5 text-faint" aria-hidden>
                    ·
                  </span>
                  <span className="tnum">{formatDateTime(entry.created_at)}</span>
                </p>
                <button
                  type="button"
                  onClick={() => toggle(entry.id)}
                  aria-expanded={expanded}
                  aria-controls={regionId}
                  className="inline-flex h-7 items-center rounded-md px-2 text-[12px] font-medium text-link transition-colors hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60"
                >
                  {expanded ? "Hide details" : "Show details"}
                </button>
              </div>

              <ChainLink entry={entry} />

              {expanded ? (
                <div id={regionId} className="mt-1 space-y-3 rounded-md border border-line bg-raised/70 p-3">
                  <div>
                    <p className="label-caps text-[10px]">Recorded details</p>
                    <div className="mt-1.5">
                      <MetadataView metadata={entry.metadata} />
                    </div>
                  </div>
                  <div>
                    <p className="label-caps text-[10px]">Entry fingerprint</p>
                    <dl className="mt-1.5 space-y-1 text-[11.5px]">
                      <div className="grid gap-x-3 sm:grid-cols-[110px_minmax(0,1fr)]">
                        <dt className="text-muted">Entry #{entry.id}</dt>
                        <dd className="break-all font-mono text-ink">{entry.entry_hash}</dd>
                      </div>
                      <div className="grid gap-x-3 sm:grid-cols-[110px_minmax(0,1fr)]">
                        <dt className="text-muted">Previous hash</dt>
                        <dd className="break-all font-mono text-ink">{entry.prev_hash}</dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                      This entry is sealed into the hash chain. Editing an earlier entry would change its hash and break the chain
                      check. Database triggers reject updates and deletes.
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function ChainBanner({ valid }: { valid: boolean }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[12.5px] leading-relaxed",
        valid ? "border-ok/30 bg-ok-soft text-ink" : "border-danger/35 bg-danger-soft text-ink",
      )}
    >
      {valid ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
      ) : (
        <Shield className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
      )}
      <p>
        <span className="font-semibold">{valid ? "Hash chain intact." : "Hash chain check failed."}</span>{" "}
        {valid
          ? "Every entry's fingerprint links to the one before it, and earlier entries cannot be edited."
          : "The stored entries do not match their fingerprints. Treat the log as unreliable and contact whoever administers the database."}
      </p>
    </div>
  );
}

export function ActorLine({ name, role }: { name: string; role: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="font-medium text-ink">{name}</span>
      <RoleBadge role={role} />
    </span>
  );
}
