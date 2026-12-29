import { useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Eye,
  EyeOff,
  FolderOpen,
  Gavel,
  Lock,
  MessageSquare,
  MessageSquareReply,
  Send,
  ShieldAlert,
  Undo2,
  Upload,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { EmptyState, Spinner } from "@/components/ui/feedback";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import type { CaseEvent } from "@/lib/types";
import { cn, formatDateTime, initialsOf, relativeTime, titleCase } from "@/lib/utils";

type FilterKey = "all" | "holder" | "comments" | "decisions";

const EVENT_META: Record<string, { label: string; tone: BadgeProps["tone"]; Icon: typeof Circle }> = {
  case_created: { label: "Case opened", tone: "neutral", Icon: FolderOpen },
  hold_placed: { label: "Hold placed", tone: "info", Icon: Lock },
  proof_uploaded: { label: "Proof uploaded", tone: "ok", Icon: Upload },
  reply_recorded: { label: "Reply recorded", tone: "ok", Icon: MessageSquareReply },
  comment: { label: "Internal comment", tone: "outline", Icon: MessageSquare },
  recommendation_submitted: { label: "Recommendation submitted", tone: "info", Icon: ClipboardCheck },
  recommendation_approved: { label: "Recommendation approved", tone: "ok", Icon: CheckCircle2 },
  recommendation_rejected: { label: "Recommendation returned", tone: "danger", Icon: Undo2 },
  recommendation_withdrawn: { label: "Recommendation withdrawn", tone: "neutral", Icon: Undo2 },
  decision: { label: "Bank decision", tone: "ok", Icon: Gavel },
  police_direction: { label: "Police direction", tone: "warn", Icon: ShieldAlert },
};

function metaFor(event: CaseEvent): { label: string; tone: BadgeProps["tone"]; Icon: typeof Circle } {
  const base = EVENT_META[event.event_type] ?? { label: titleCase(event.event_type), tone: "neutral" as const, Icon: Circle };
  if (event.event_type === "decision") {
    const outcome = String(event.metadata?.outcome ?? "");
    if (outcome === "continue_hold" || outcome === "escalate") return { ...base, tone: "warn" };
    return base;
  }
  return base;
}

function isDecisionLike(event: CaseEvent): boolean {
  return (
    event.event_type === "decision" ||
    event.event_type === "police_direction" ||
    event.event_type.startsWith("recommendation_")
  );
}

function roleLabel(role: string | null | undefined): string {
  switch (role) {
    case "holder":
      return "Account holder";
    case "analyst":
      return "Bank analyst";
    case "approver":
      return "Bank approver";
    case "police":
      return "Police";
    case "system":
      return "Automatic";
    default:
      return role ? titleCase(role) : "System";
  }
}

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All activity" },
  { key: "holder", label: "Holder can see" },
  { key: "comments", label: "Comments" },
  { key: "decisions", label: "Decisions & recommendations" },
];

function matches(event: CaseEvent, filter: FilterKey): boolean {
  switch (filter) {
    case "holder":
      return Boolean(event.is_holder_visible);
    case "comments":
      return event.event_type === "comment";
    case "decisions":
      return isDecisionLike(event);
    default:
      return true;
  }
}

function MetadataBlock({ metadata }: { metadata: Record<string, unknown> }) {
  const entries = Object.entries(metadata ?? {});
  if (entries.length === 0) return null;
  return (
    <dl className="mt-2 grid gap-x-4 gap-y-1 rounded-md border border-line bg-raised px-3 py-2 text-[11.5px] sm:grid-cols-[minmax(90px,auto)_minmax(0,1fr)]">
      {entries.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-mono text-muted">{k}</dt>
          <dd className="break-all font-mono text-ink">
            {typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function CaseTimeline({
  caseId,
  events,
  onEventsChange,
}: {
  caseId: string;
  events: CaseEvent[];
  onEventsChange: (events: CaseEvent[]) => void;
}) {
  const toast = useToast();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const ordered = useMemo(
    () => [...events].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)),
    [events],
  );
  const filtered = useMemo(() => ordered.filter((e) => matches(e, filter)), [ordered, filter]);

  const counts: Record<FilterKey, number> = {
    all: ordered.length,
    holder: ordered.filter((e) => matches(e, "holder")).length,
    comments: ordered.filter((e) => matches(e, "comments")).length,
    decisions: ordered.filter((e) => matches(e, "decisions")).length,
  };

  async function postComment(e: FormEvent) {
    e.preventDefault();
    const body = comment.trim();
    if (body.length < 2) {
      setError("Write a comment before posting.");
      return;
    }
    setPosting(true);
    setError(null);
    try {
      const res = await api<{ event_id: string; events: CaseEvent[] }>(`/api/console/cases/${caseId}/comments`, {
        method: "POST",
        body: { body },
      });
      onEventsChange(res.events);
      setComment("");
      toast.push({ title: "Comment added to the case timeline", tone: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "The comment could not be posted.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="card p-4 sm:p-5" aria-labelledby="timeline-comment-heading">
        <h2 id="timeline-comment-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
          Add an internal comment
        </h2>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
          Everyone working on this case sees comments. The account holder cannot see them and they are never shown as a decision reason.
        </p>
        <form onSubmit={postComment} className="mt-3" noValidate>
          <label htmlFor="timeline-comment" className="sr-only">
            Internal comment
          </label>
          <Textarea
            id="timeline-comment"
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Write what you checked, what you need from a colleague, or what the police unit should know."
            maxLength={2000}
            rows={3}
            className="min-h-[80px]"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "timeline-comment-error" : undefined}
            disabled={posting}
          />
          {error ? (
            <p id="timeline-comment-error" role="alert" className="field-error">
              {error}
            </p>
          ) : null}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11.5px] text-faint">Plain text only · visible to bank staff and the police unit on this case</p>
            <Button type="submit" size="sm" disabled={posting || comment.trim().length < 2}>
              {posting ? <Spinner className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" aria-hidden />}
              {posting ? "Posting…" : "Post comment"}
            </Button>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter timeline">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.key)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60",
                active
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-surface text-muted hover:bg-raised hover:text-ink",
              )}
            >
              {f.label}
              <span
                className={cn(
                  "rounded px-1 text-[11px] font-semibold leading-[16px] tnum",
                  active ? "bg-white/15 text-accent-ink" : "bg-raised text-muted",
                )}
              >
                {counts[f.key]}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" />}
          title={ordered.length === 0 ? "No activity recorded yet" : "Nothing matches this filter"}
          body={
            ordered.length === 0
              ? "Events appear here as the case moves: proof uploads, comments, recommendations and decisions."
              : "Choose “All activity” to see the whole shared timeline."
          }
          action={
            ordered.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={() => setFilter("all")}>
                Show all activity
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ol className="relative space-y-3" aria-label="Case timeline, newest first">
          {filtered.map((event) => {
            const meta = metaFor(event);
            const Icon = meta.Icon;
            const actor = event.actor_name || "System";
            const isComment = event.event_type === "comment";
            const visible = Boolean(event.is_holder_visible);
            const hasMeta = Object.keys(event.metadata ?? {}).length > 0;
            return (
              <li key={event.id} className="relative pl-[34px] sm:pl-[40px]">
                <span
                  className={cn(
                    "absolute left-0 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full border bg-surface sm:h-8 sm:w-8",
                    visible ? "border-link/40 text-link" : "border-line text-muted",
                  )}
                  aria-hidden
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                </span>
                <article className={cn("card p-3.5 sm:p-4", isComment && "bg-raised/70")}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <Badge tone={meta.tone} className="px-1.5 py-0 text-[10.5px]">
                      {meta.label}
                    </Badge>
                    {visible ? (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-ok">
                        <Eye className="h-3 w-3" aria-hidden />
                        Holder can see this
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11.5px] text-faint">
                        <EyeOff className="h-3 w-3" aria-hidden />
                        Internal only
                      </span>
                    )}
                    <span className="ml-auto whitespace-nowrap text-[11.5px] text-muted tnum" title={formatDateTime(event.created_at)}>
                      {relativeTime(event.created_at)}
                    </span>
                  </div>

                  <p className={cn("mt-2 text-[13.5px] leading-relaxed text-ink", isComment && "whitespace-pre-wrap break-words")}>
                    {event.body}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                    <span
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-raised text-[9.5px] font-semibold text-muted"
                      aria-hidden
                    >
                      {initialsOf(actor)}
                    </span>
                    <span className="font-medium text-ink">{actor}</span>
                    <span aria-hidden>·</span>
                    <span>{roleLabel(event.actor_role)}</span>
                    <span aria-hidden>·</span>
                    <span className="tnum">{formatDateTime(event.created_at)}</span>
                  </div>

                  {hasMeta ? (
                    <details className="group mt-2">
                      <summary className="cursor-pointer select-none list-none text-[12px] font-medium text-link hover:underline">
                        <span className="group-open:hidden">Show recorded details</span>
                        <span className="hidden group-open:inline">Hide recorded details</span>
                      </summary>
                      <MetadataBlock metadata={event.metadata} />
                    </details>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
