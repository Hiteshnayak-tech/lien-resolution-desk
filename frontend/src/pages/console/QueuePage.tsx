import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  Inbox,
  RefreshCw,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorPanel, Skeleton } from "@/components/ui/feedback";
import { DEADLINE_LABEL, QUEUE_META, QueueBadge, ROLE_LABEL } from "@/components/console/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { CaseCounts, CaseListItem, CaseListResponse, Deadline } from "@/lib/types";
import { cn, daysLabel, formatDate, formatINR, relativeTime } from "@/lib/utils";

type FilterKey = "all" | "needs_review" | "awaiting_approval" | "decided" | "overdue" | "closed";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All cases" },
  { key: "needs_review", label: "Proof to review" },
  { key: "awaiting_approval", label: "Awaiting approval" },
  { key: "decided", label: "Decided · money held" },
  { key: "overdue", label: "Overdue" },
  { key: "closed", label: "Closed" },
];

const HEADINGS: Record<string, { title: string; body: string }> = {
  analyst: {
    title: "Review queue",
    body: "Proof that account holders have sent, with overdue cases first. Open a case to compare the original documents with the automated reading.",
  },
  approver: {
    title: "Approval queue",
    body: "Recommendations waiting for your decision come first. You are a different person from the analyst who recommended, so every decision has two pairs of eyes.",
  },
  police: {
    title: "Shared cases",
    body: "Only cases shared with your unit appear here. Read the record, add a comment for the bank, or direct an active hold to continue.",
  },
};

function matchesFilter(item: CaseListItem, filter: FilterKey): boolean {
  switch (filter) {
    case "needs_review":
      return item.queue_state === "review_proof";
    case "awaiting_approval":
      return item.queue_state === "awaiting_approval";
    case "decided":
      return item.queue_state === "decided";
    case "overdue":
      return item.flags.includes("overdue") && item.queue_state !== "resolved";
    case "closed":
      return item.queue_state === "resolved";
    default:
      return true;
  }
}

function nextDeadlineText(dl: Deadline | null): string {
  if (!dl) return "No open dates";
  const d = dl.days_remaining;
  if (dl.status === "completed") return "Done";
  if (dl.status === "overdue") {
    const n = Math.max(1, Math.abs(d));
    return `Overdue by ${n} day${n === 1 ? "" : "s"}`;
  }
  if (d <= 0) return "Due today";
  return d === 1 ? "1 day left" : `${d} days left`;
}

function ProofTag({ status }: { status: CaseListItem["proof_status"] }) {
  if (status === "ready") {
    return (
      <Badge tone="ok" className="px-1.5 py-0 text-[10.5px]">
        Ready
      </Badge>
    );
  }
  if (status === "partial") {
    return (
      <Badge tone="warn" className="px-1.5 py-0 text-[10.5px]">
        Partial
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" className="px-1.5 py-0 text-[10.5px]">
      No proof
    </Badge>
  );
}

export default function QueuePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = user?.role ?? "analyst";
  const heading = HEADINGS[role] ?? HEADINGS.analyst;

  const [data, setData] = useState<CaseListResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    document.title = `${heading.title} · Lien Resolution Desk`;
    document.documentElement.lang = "en";
  }, [heading.title]);

  const load = useCallback(async (quiet = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (quiet) setRefreshing(true);
    else setStatus("loading");
    setError("");
    try {
      const res = await api<CaseListResponse>("/api/console/cases", { signal: controller.signal });
      setData(res);
      setStatus("ready");
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "");
      if (!quiet) setStatus("error");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts: CaseCounts = data?.counts ?? { all: 0, needs_review: 0, awaiting_approval: 0, decided: 0, overdue: 0, closed: 0 };

  const items = useMemo(() => {
    const list = data?.items ?? [];
    const q = query.trim().toLowerCase();
    return list.filter((item) => {
      if (!matchesFilter(item, filter)) return false;
      if (!q) return true;
      return [item.case_number, item.title, item.holder_name, item.account_number_masked, item.police_unit]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [data, filter, query]);

  // Keep the keyboard cursor inside the visible list.
  const activeId = cursor && items.some((i) => i.id === cursor) ? cursor : (items[0]?.id ?? null);

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (query) setQuery("");
      else e.currentTarget.blur();
    }
  };

  useEffect(() => {
    const handler = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (typing || status !== "ready" || items.length === 0) return;

      const idx = Math.max(0, items.findIndex((i) => i.id === activeId));
      if (e.key === "j") {
        e.preventDefault();
        setCursor(items[Math.min(items.length - 1, idx + 1)].id);
      } else if (e.key === "k") {
        e.preventDefault();
        setCursor(items[Math.max(0, idx - 1)].id);
      } else if (e.key === "Enter" && activeId && !(target instanceof HTMLButtonElement) && !(target instanceof HTMLAnchorElement)) {
        e.preventDefault();
        navigate(`/console/cases/${activeId}`);
      } else if (e.key === "Home") {
        e.preventDefault();
        setCursor(items[0].id);
      } else if (e.key === "End") {
        e.preventDefault();
        setCursor(items[items.length - 1].id);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [activeId, items, navigate, status]);

  const hasFilter = filter !== "all" || query.trim() !== "";
  const clearFilters = () => {
    setFilter("all");
    setQuery("");
    setCursor(null);
  };

  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">{heading.title}</h1>
          <p className="mt-1.5 max-w-[70ch] text-[13.5px] leading-relaxed text-muted">{heading.body}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {data ? <span className="hidden text-[12px] text-faint tnum sm:inline">Updated {relativeTime(data.as_of)}</span> : null}
          <Button variant="secondary" size="sm" onClick={() => void load(true)} disabled={refreshing || status === "loading"}>
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters + search */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 py-0.5" role="tablist" aria-label="Filter cases">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(f.key);
                  setCursor(null);
                }}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-[12.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60",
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

        <div className="flex items-center gap-2">
          <div className="relative w-full lg:w-[268px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKey}
              placeholder="Search case, holder or account"
              aria-label="Search cases"
              className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-8 text-[13px] text-ink placeholder:text-faint focus:border-link focus:outline-none focus:ring-2 focus:ring-link/25 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted hover:bg-raised hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : (
              <span className="kbd pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 sm:inline-flex">/</span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mt-4">
        {status === "loading" && !data ? <QueueSkeleton /> : null}

        {status === "error" && !data ? (
          <ErrorPanel
            title="The queue could not be loaded"
            body={error || "Check that the server is running and try again. No case data has been changed."}
            onRetry={() => void load()}
          />
        ) : null}

        {data ? (
          items.length === 0 ? (
            <EmptyState
              icon={hasFilter ? <SearchX className="h-5 w-5" /> : <Inbox className="h-5 w-5" />}
              title={hasFilter ? "No cases match this view" : "Your queue is clear"}
              body={
                hasFilter ? (
                  "Try a different filter or clear the search."
                ) : role === "approver" ? (
                  "There are no cases waiting for a decision right now. New recommendations will appear here."
                ) : role === "police" ? (
                  "No cases have been shared with your unit yet."
                ) : (
                  "There are no cases assigned to your organisation right now."
                )
              }
              action={
                hasFilter ? (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="card hidden overflow-hidden lg:block">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="w-[29%] pl-4">Case</th>
                      <th className="w-[20%]">Account holder</th>
                      <th className="w-[13%] text-right">On hold</th>
                      <th className="w-[19%]">Stage</th>
                      <th className="w-[11%]">Next date</th>
                      <th className="w-[8%] pr-4 text-right">Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => {
                      const selected = item.id === activeId;
                      const dl = item.deadline;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => {
                            setCursor(item.id);
                            navigate(`/console/cases/${item.id}`);
                          }}
                          onMouseEnter={() => setCursor(item.id)}
                          className={cn(
                            "cursor-pointer transition-colors duration-100",
                            selected ? "bg-accent-soft/70" : "hover:bg-raised/70",
                          )}
                        >
                          <td className="relative py-3 pl-4">
                            {selected ? <span className="absolute inset-y-0 left-0 w-[3px] bg-link" aria-hidden /> : null}
                            <div className="flex items-center gap-2.5">
                              <span className="min-w-0">
                                <Link
                                  to={`/console/cases/${item.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="block text-[13px] font-semibold text-ink tnum hover:text-link"
                                >
                                  {item.case_number}
                                </Link>
                                <span className="mt-0.5 block max-w-[300px] truncate text-[12.5px] text-muted">{item.title}</span>
                              </span>
                            </div>
                          </td>
                          <td>
                            <span className="block max-w-[210px] truncate text-[13px] font-medium text-ink">{item.holder_name}</span>
                            <span className="mt-0.5 block text-[12px] text-muted tnum">{item.account_number_masked}</span>
                          </td>
                          <td className="text-right">
                            <span className="block text-[13.5px] font-semibold text-ink tnum">{formatINR(item.amount_held_paise)}</span>
                            <span className="mt-0.5 block text-[11.5px] text-muted tnum">
                              {item.amount_held_paise === 0 ? `${formatINR(item.amount_released_paise)} released` : `of ${formatINR(item.traced_amount_paise)} traced`}
                            </span>
                          </td>
                          <td>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <QueueBadge state={item.queue_state} />
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
                              <span className="inline-flex items-center gap-1">
                                <ProofTag status={item.proof_status} />
                                <span className="tnum">{item.documents_count} doc{item.documents_count === 1 ? "" : "s"}</span>
                              </span>
                              {item.flags.includes("overdue") ? (
                                <span className="inline-flex items-center gap-1 font-medium text-danger">
                                  <AlertTriangle className="h-3 w-3" aria-hidden />
                                  Overdue
                                </span>
                              ) : null}
                              {item.flags.includes("awaiting_you") ? (
                                <span className="inline-flex items-center gap-1 font-medium text-link">
                                  <span className="h-1.5 w-1.5 rounded-full bg-link" aria-hidden />
                                  Needs you
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td>
                            {dl ? (
                              <>
                                <span className="block text-[12.5px] font-medium text-ink tnum">{formatDate(dl.due_at)}</span>
                                <span
                                  className={cn(
                                    "mt-0.5 block text-[11.5px] tnum",
                                    dl.status === "overdue" ? "font-medium text-danger" : dl.status === "due_soon" ? "font-medium text-warn" : "text-muted",
                                  )}
                                >
                                  {DEADLINE_LABEL[dl.key]}: {nextDeadlineText(dl)}
                                </span>
                              </>
                            ) : (
                              <span className="text-[12.5px] text-muted">Closed</span>
                            )}
                          </td>
                          <td className="pr-4 text-right">
                            <span className="block whitespace-nowrap text-[12px] text-muted">{relativeTime(item.last_activity_at)}</span>
                            <ArrowRight className="ml-auto mt-1 h-3.5 w-3.5 text-faint" aria-hidden />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="flex items-center justify-between gap-4 border-t border-line bg-raised/60 px-4 py-2 text-[11.5px] text-muted">
                  <span>
                    Showing <span className="font-medium text-ink tnum">{items.length}</span> of {counts.all} case{counts.all === 1 ? "" : "s"}
                  </span>
                  <span className="hidden items-center gap-3 xl:flex">
                    <span className="inline-flex items-center gap-1">
                      <span className="kbd">j</span>
                      <span className="kbd">k</span> move
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="kbd">Enter</span> open
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="kbd">/</span> search
                    </span>
                  </span>
                </div>
              </div>

              {/* Mobile cards */}
              <ul className="space-y-2.5 lg:hidden">
                {items.map((item) => {
                  const dl = item.deadline;
                  return (
                    <li key={item.id}>
                      <Link
                        to={`/console/cases/${item.id}`}
                        className="block rounded-lg border border-line bg-surface p-4 transition-colors active:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-semibold text-link tnum">{item.case_number}</p>
                            <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">{item.holder_name}</p>
                            <p className="mt-0.5 truncate text-[12.5px] text-muted">{item.title}</p>
                          </div>
                          <QueueBadge state={item.queue_state} className="shrink-0" />
                        </div>
                        <div className="mt-3 flex items-end justify-between gap-3 border-t border-line pt-3">
                          <div>
                            <p className="label-caps text-[10px]">On hold</p>
                            <p className="mt-0.5 text-[20px] font-semibold leading-none tracking-[-0.02em] text-ink tnum">
                              {formatINR(item.amount_held_paise)}
                            </p>
                          </div>
                          <div className="text-right">
                            {dl ? (
                              <>
                                <p className="text-[12px] font-medium text-ink tnum">{formatDate(dl.due_at)}</p>
                                <p
                                  className={cn(
                                    "mt-0.5 text-[11.5px] tnum",
                                    dl.status === "overdue" ? "font-medium text-danger" : dl.status === "due_soon" ? "font-medium text-warn" : "text-muted",
                                  )}
                                >
                                  {DEADLINE_LABEL[dl.key]} · {nextDeadlineText(dl)}
                                </p>
                              </>
                            ) : (
                              <p className="text-[12px] text-muted">Closed</p>
                            )}
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-muted">
                          <ProofTag status={item.proof_status} />
                          <span className="tnum">{item.documents_count} doc{item.documents_count === 1 ? "" : "s"}</span>
                          {item.flags.includes("overdue") ? (
                            <span className="inline-flex items-center gap-1 font-medium text-danger">
                              <AlertTriangle className="h-3 w-3" aria-hidden /> Overdue
                            </span>
                          ) : null}
                          {item.flags.includes("awaiting_you") ? (
                            <span className="font-medium text-link">Needs you</span>
                          ) : null}
                          <span className="ml-auto inline-flex items-center gap-1 text-faint">
                            {relativeTime(item.last_activity_at)}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )
        ) : null}
      </div>

      {data ? (
        <p className="mt-5 flex items-center gap-2 text-[12px] text-faint">
          <FileSearch className="h-3.5 w-3.5" aria-hidden />
          Signed in as {user?.name} · {ROLE_LABEL[role]} · {user?.organisation}
        </p>
      ) : null}
    </div>
  );
}

function QueueSkeleton() {
  return (
    <div className="card overflow-hidden" aria-busy="true" aria-label="Loading cases">
      <div className="hidden lg:block">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-6 border-b border-line px-4 py-4 last:border-b-0">
            <div className="w-[26%] space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-44" />
            </div>
            <div className="w-[18%] space-y-2">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <div className="ml-auto w-[12%] space-y-2">
              <Skeleton className="ml-auto h-4 w-24" />
              <Skeleton className="ml-auto h-3 w-20" />
            </div>
            <div className="w-[18%] space-y-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-3 w-24" />
            </div>
            <div className="w-[12%] space-y-2">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-3 p-4 lg:hidden">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-lg border border-line p-4">
            <div className="flex justify-between">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-5 w-24" />
            </div>
            <Skeleton className="mt-3 h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-48" />
            <div className="mt-4 flex justify-between">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
