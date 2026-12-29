import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Search, SearchX, ScrollText, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { EmptyState, ErrorPanel, Skeleton } from "@/components/ui/feedback";
import { AuditList, ChainBanner, actionMeta } from "@/components/console/AuditList";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import type { AuditEntry, AuditResponse } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";

function haystack(entry: AuditEntry): string {
  return [
    actionMeta(entry.action).label,
    entry.action,
    entry.actor_name ?? "",
    entry.actor_role ?? "",
    entry.entity_type,
    entry.entity_id ?? "",
    entry.case_id ?? "",
    JSON.stringify(entry.metadata ?? {}),
  ]
    .join(" ")
    .toLowerCase();
}

export default function AuditPage() {
  const { user } = useAuth();
  const [data, setData] = useState<AuditResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    document.title = "Audit log · Lien Resolution Desk";
    document.documentElement.lang = "en";
  }, []);

  const load = useCallback(async (quiet = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (quiet) setRefreshing(true);
    else setStatus("loading");
    setError("");
    try {
      const res = await api<AuditResponse>("/api/console/audit", { signal: controller.signal });
      setData(res);
      setLoadedAt(new Date().toISOString());
      setStatus("ready");
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      if (quiet) {
        setError(err instanceof Error ? err.message : "");
      } else {
        setError(err instanceof Error ? err.message : "");
        setStatus("error");
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entries = data?.entries ?? [];

  const actionOptions = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) set.add(e.action);
    return Array.from(set)
      .sort((a, b) => actionMeta(a).label.localeCompare(actionMeta(b).label))
      .map((key) => ({ key, label: actionMeta(key).label }));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (action !== "all" && e.action !== action) return false;
      if (!q) return true;
      return haystack(e).includes(q);
    });
  }, [entries, action, query]);

  const hasFilter = query.trim() !== "" || action !== "all";

  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">Audit log</h1>
            {data ? (
              <Badge tone="neutral" className="shrink-0">
                Read-only
              </Badge>
            ) : null}
          </div>
          <p className="mt-1.5 max-w-[76ch] text-[13.5px] leading-relaxed text-muted">
            Every action on the cases you can see, appended in the order it happened and sealed with a hash chain. Sign-ins are recorded
            too. Entries can never be edited or deleted.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {loadedAt ? <span className="hidden text-[12px] text-faint sm:inline tnum">Updated {relativeTime(loadedAt)}</span> : null}
          <Button variant="secondary" size="sm" onClick={() => void load(true)} disabled={refreshing || status === "loading"}>
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden />
            Refresh
          </Button>
        </div>
      </div>

      {status === "loading" && !data ? <AuditSkeleton /> : null}

      {status === "error" && !data ? (
        <ErrorPanel
          className="mt-5"
          title="The audit log could not be loaded"
          body={error || "Check that the server is running and try again. Nothing has been changed."}
          onRetry={() => void load()}
        />
      ) : null}

      {data ? (
        <>
          <div className="mt-4 space-y-2.5">
            <ChainBanner valid={data.chain_valid} />
            {error ? (
              <p role="alert" className="rounded-md border border-danger/35 bg-danger-soft px-3 py-2 text-[12.5px] text-ink">
                Refresh failed: {error} Showing the entries loaded earlier.
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-[12.5px] text-muted">
              <span className="font-medium text-ink">Scope:</span> {data.scope}.{" "}
              <span className="tnum">
                {entries.length} entr{entries.length === 1 ? "y" : "ies"} loaded, newest first.
              </span>
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-[300px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search action, person, case or detail"
                  aria-label="Search audit entries"
                  className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-8 text-[13px] text-ink placeholder:text-faint focus:border-link focus:outline-none focus:ring-2 focus:ring-link/25 [&::-webkit-search-cancel-button]:hidden"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted hover:bg-raised hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>
              <div className="w-full sm:w-[230px]">
                <Select
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                  aria-label="Filter by action"
                  className="h-9 w-full text-[13px]"
                >
                  <option value="all">All actions</option>
                  {actionOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          <div className="mt-4">
            {filtered.length === 0 && hasFilter ? (
              <EmptyState
                icon={<SearchX className="h-5 w-5" />}
                title="No audit entries match"
                body="Try a different search term or action, or clear the filters to see the whole log."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setAction("all");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : entries.length === 0 ? (
              <EmptyState
                icon={<ScrollText className="h-5 w-5" />}
                title="No audit entries yet"
                body="Sign-ins and case actions will appear here as they happen."
              />
            ) : (
              <>
                {hasFilter ? (
                  <p className="mb-2 text-[12px] text-muted tnum">
                    Showing {filtered.length} of {entries.length} loaded entries
                  </p>
                ) : null}
                <AuditList entries={filtered} showCase />
              </>
            )}
          </div>

          <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-faint">
            <ScrollText className="h-3.5 w-3.5" aria-hidden />
            Signed in as {user?.name} · Read-only view · Entries are returned newest first and capped at the latest 300.
          </p>
        </>
      ) : null}
    </div>
  );
}

function AuditSkeleton() {
  return (
    <div className="mt-5 space-y-2" aria-busy="true" aria-label="Loading audit log">
      <Skeleton className="h-12 w-full rounded-lg" />
      <div className="flex items-center justify-between gap-4 pt-3">
        <Skeleton className="h-4 w-72" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-9 w-40" />
        </div>
      </div>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="card space-y-2.5 p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="ml-auto h-4 w-16" />
          </div>
          <Skeleton className="h-3.5 w-64" />
          <Skeleton className="h-4 w-72" />
        </div>
      ))}
    </div>
  );
}
