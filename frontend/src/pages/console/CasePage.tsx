import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  History,
  Info,
  RefreshCw,
  ScrollText,
  Waypoints,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorPanel, Skeleton } from "@/components/ui/feedback";
import { ChainBanner, AuditList } from "@/components/console/AuditList";
import { CaseTimeline } from "@/components/console/CaseTimeline";
import { DEADLINE_LABEL, DeadlineBadge, MetaItem, QueueBadge } from "@/components/console/shared";
import { ProofReview } from "@/components/console/review/ProofReview";
import { WhyThisAmount } from "@/components/console/review/WhyThisAmount";
import {
  AnalystPanel,
  ApproverDecisionPanel,
  OutcomeBanner,
  PendingBanner,
  PoliceDirectionPanel,
  RecommendationHistory,
} from "@/components/console/review/DecisionPanels";
import { MoneyTrail } from "@/components/console/trail/MoneyTrail";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import type { AuditResponse, CaseEvent, StaffDetail, TracingView } from "@/lib/types";
import { cn, formatDate, formatDateLong, formatINR, relativeTime, titleCase } from "@/lib/utils";

type TabKey = "review" | "trail" | "timeline" | "audit";
type LoadStatus = "idle" | "loading" | "ready" | "error";

const TABS: { key: TabKey; label: string; Icon: typeof ClipboardCheck }[] = [
  { key: "review", label: "Review", Icon: ClipboardCheck },
  { key: "trail", label: "Money trail", Icon: Waypoints },
  { key: "timeline", label: "Timeline", Icon: History },
  { key: "audit", label: "Audit", Icon: ScrollText },
];

function readTab(value: string | null): TabKey {
  return value === "trail" || value === "timeline" || value === "audit" ? value : "review";
}

export default function CasePage() {
  const { caseId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const tab = readTab(searchParams.get("tab"));

  const [detail, setDetail] = useState<StaffDetail | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [nonce, setNonce] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const [trail, setTrail] = useState<TracingView | null>(null);
  const [trailStatus, setTrailStatus] = useState<LoadStatus>("idle");
  const [trailError, setTrailError] = useState("");
  const [trailNonce, setTrailNonce] = useState(0);

  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [auditStatus, setAuditStatus] = useState<LoadStatus>("idle");
  const [auditError, setAuditError] = useState("");
  const [auditNonce, setAuditNonce] = useState(0);

  /* --------------------------------------------------------------- detail */
  const loadDetail = useCallback(async (id: string, quiet: boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (quiet) setRefreshing(true);
    else {
      setStatus("loading");
      setError("");
    }
    try {
      const res = await api<StaffDetail>(`/api/console/cases/${encodeURIComponent(id)}`, { signal: controller.signal });
      setDetail(res);
      setStatus("ready");
      setError("");
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      const message = err instanceof Error ? err.message : "The case could not be loaded.";
      if (quiet) {
        toast.push({ title: "Could not refresh this case", description: message, tone: "error" });
      } else {
        setError(message);
        setStatus("error");
      }
    } finally {
      setRefreshing(false);
    }
  }, [toast]);

  // Reset everything when the case in the URL changes.
  useEffect(() => {
    setDetail(null);
    setStatus("loading");
    setError("");
    setTrail(null);
    setTrailStatus("idle");
    setTrailError("");
    setAudit(null);
    setAuditStatus("idle");
    setAuditError("");
    setTrailNonce(0);
    setAuditNonce(0);
    return () => abortRef.current?.abort();
  }, [caseId]);

  useEffect(() => {
    if (!caseId) return;
    void loadDetail(caseId, false);
  }, [caseId, nonce, loadDetail]);

  useEffect(() => {
    document.documentElement.lang = "en";
    document.title = detail
      ? `${detail.case.case_number} · ${detail.case.title} · Lien Resolution Desk`
      : "Case · Lien Resolution Desk";
  }, [detail]);

  const hasDetail = detail !== null && detail.case.id === caseId;

  /* ------------------------------------------------------------ money trail */
  useEffect(() => {
    if (tab !== "trail" || !hasDetail) return;
    let alive = true;
    const controller = new AbortController();
    setTrailError("");
    setTrailStatus((prev) => (prev === "ready" && trail?.case_id === caseId ? "ready" : "loading"));
    api<TracingView>(`/api/console/cases/${encodeURIComponent(caseId)}/tracing`, { signal: controller.signal })
      .then((res) => {
        if (!alive) return;
        setTrail(res);
        setTrailStatus("ready");
      })
      .catch((err) => {
        if ((err as Error)?.name === "AbortError") return;
        if (!alive) return;
        setTrailError(err instanceof Error ? err.message : "The money trail could not be loaded.");
        setTrailStatus("error");
      });
    return () => {
      alive = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, caseId, trailNonce, hasDetail]);

  /* ------------------------------------------------------------------ audit */
  useEffect(() => {
    if (tab !== "audit" || !hasDetail) return;
    let alive = true;
    setAuditError("");
    setAuditStatus("loading");
    api<AuditResponse>(`/api/console/audit?case_id=${encodeURIComponent(caseId)}`)
      .then((res) => {
        if (!alive) return;
        setAudit(res);
        setAuditStatus("ready");
      })
      .catch((err) => {
        if (!alive) return;
        setAuditError(err instanceof Error ? err.message : "The audit trail could not be loaded.");
        setAuditStatus("error");
      });
    return () => {
      alive = false;
    };
  }, [tab, caseId, auditNonce, hasDetail]);

  /* --------------------------------------------------------------- actions */
  const handleUpdated = useCallback((next: StaffDetail) => {
    setDetail(next);
    setStatus("ready");
    setTrailNonce((n) => n + 1);
    setAuditNonce((n) => n + 1);
  }, []);

  const handleEvents = useCallback((events: CaseEvent[]) => {
    setDetail((prev) => (prev ? { ...prev, events } : prev));
    setAuditNonce((n) => n + 1);
  }, []);

  const changeTab = (next: TabKey) => {
    const params = new URLSearchParams(searchParams);
    if (next === "review") params.delete("tab");
    else params.set("tab", next);
    setSearchParams(params, { replace: false });
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  };

  const manualRefresh = async () => {
    await loadDetail(caseId, true);
    setTrailNonce((n) => n + 1);
    setAuditNonce((n) => n + 1);
  };

  const tabCounts = useMemo<Partial<Record<TabKey, number>>>(() => {
    if (!detail) return {};
    return { review: detail.documents.length, timeline: detail.events.length };
  }, [detail]);

  /* --------------------------------------------------------------- render */
  if (status === "loading" && !detail) return <CaseSkeleton />;

  if (status === "error" && !detail) {
    return (
      <div className="animate-fade-in">
        <Link to="/console" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to queue
        </Link>
        <ErrorPanel
          className="mt-4"
          title="This case could not be opened"
          body={`${error || "The case could not be loaded."} It may not exist, or it may not be shared with your role or unit.`}
          onRetry={() => setNonce((n) => n + 1)}
        />
      </div>
    );
  }

  if (!detail) return null;

  const c = detail.case;
  const hold = detail.hold;
  const held = hold?.amount_held_paise ?? 0;
  const next = detail.next_deadline;
  const maxHold = detail.deadlines.find((d) => d.key === "max_hold") ?? null;
  const showTrail = trail && trail.case_id === caseId;

  return (
    <div className="animate-fade-in">
      {/* Breadcrumb + heading */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12.5px] text-muted">
          <Link to="/console" className="inline-flex items-center gap-1.5 font-medium hover:text-ink">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Queue
          </Link>
          <span className="text-faint" aria-hidden>
            /
          </span>
          <span className="font-medium text-ink tnum">{c.case_number}</span>
        </nav>
        <div className="flex items-center gap-2.5">
          <span className="hidden text-[12px] text-faint sm:inline">Updated {relativeTime(detail.as_of)}</span>
          <Button variant="secondary" size="sm" onClick={() => void manualRefresh()} disabled={refreshing || status === "loading"}>
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>

      <header className="mt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <QueueBadge state={detail.queue_state} />
          {detail.has_overdue ? (
            <Badge tone="danger">
              <AlertTriangle className="h-3 w-3" aria-hidden />
              Deadline overdue
            </Badge>
          ) : null}
          {detail.active_hold ? (
            <Badge tone="neutral">{titleCase(c.crime_type)}</Badge>
          ) : (
            <Badge tone="ok">
              <CheckCircle2 className="h-3 w-3" aria-hidden />
              Hold released
            </Badge>
          )}
        </div>
        <h1 className="mt-2 max-w-[34ch] text-balance text-[23px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">
          {c.title}
        </h1>
        <p className="mt-2 max-w-[80ch] text-[13.5px] leading-relaxed text-muted">{c.description}</p>
      </header>

      {/* Case facts */}
      <section className="card mt-4" aria-label="Case facts">
        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 p-4 sm:grid-cols-4 sm:p-5">
          <MetaItem label="On hold now">
            <span className="block text-[17px] font-semibold leading-tight tracking-[-0.01em] tnum">{formatINR(held)}</span>
            <span className="mt-0.5 block text-[11.5px] leading-snug text-muted tnum">
              {hold
                ? `Usable ${formatINR(hold.usable_balance_paise)} · Balance ${formatINR(hold.total_balance_paise)}`
                : "No hold on this account"}
            </span>
          </MetaItem>
          <MetaItem label="Next deadline">
            {next ? (
              <>
                <span className="block font-medium tnum">
                  {DEADLINE_LABEL[next.key] ?? titleCase(next.key)} · {formatDate(next.due_at)}
                </span>
                <span className="mt-1 block">
                  <DeadlineBadge deadline={next} />
                </span>
              </>
            ) : (
              <>
                <span className="block font-medium">No open dates</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  {detail.active_hold ? "Waiting on the next step" : "This hold is closed"}
                </span>
              </>
            )}
          </MetaItem>
          <MetaItem label="Account holder">
            <span className="block font-medium">{detail.account?.name ?? "—"}</span>
            <span className="mt-0.5 block text-[11.5px] leading-snug text-muted tnum">
              {detail.account ? `${detail.account.account_number_masked} · ${detail.account.bank_name}` : "No account on record"}
            </span>
          </MetaItem>
          <MetaItem label="Fraud money traced">
            <span className="block font-semibold tnum">{formatINR(c.traced_amount_paise)}</span>
            <span className="mt-0.5 block text-[11.5px] leading-snug text-muted tnum">
              {formatINR(c.reported_amount_paise)} reported · incident {formatDate(c.incident_at)}
            </span>
          </MetaItem>
          <MetaItem label="Holder's reply">
            {c.holder_responded_at ? (
              <>
                <span className="block font-medium tnum">{formatDate(c.holder_responded_at)}</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">{relativeTime(c.holder_responded_at)}</span>
              </>
            ) : (
              <>
                <span className="block font-medium">Not yet</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  {detail.deadlines.find((d) => d.key === "response" && d.completed && !c.holder_responded_at)
                    ? "Reply deadline passed"
                    : "Waiting for proof or a reply"}
                </span>
              </>
            )}
          </MetaItem>
          <MetaItem label="Police unit">
            <span className="block font-medium">{c.police_unit}</span>
            <span className="mt-0.5 block text-[11.5px] text-muted">Sees this case only if shared</span>
          </MetaItem>
          <MetaItem label="Bank decision">
            {detail.bank_decision_at ? (
              <>
                <span className="block font-medium tnum">{formatDate(detail.bank_decision_at)}</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">Recorded by an approver</span>
              </>
            ) : (
              <>
                <span className="block font-medium">Not decided yet</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">No approver decision on record</span>
              </>
            )}
          </MetaItem>
          <MetaItem label={c.legal_hold_until ? "Hold extended to" : "Maximum hold date"}>
            <span className="block font-medium tnum">
              {formatDate(c.legal_hold_until ?? maxHold?.due_at ?? null)}
            </span>
            <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">
              {c.legal_hold_until
                ? "Police direction extends the bank's hold date"
                : `Hold started ${formatDate(c.hold_started_at)}`}
            </span>
          </MetaItem>
        </dl>
      </section>

      {/* Tabs */}
      <div className="sticky top-14 z-30 -mx-4 mt-5 border-b border-line bg-canvas px-4 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8">
        <div role="tablist" aria-label="Case sections" className="no-scrollbar -mb-px flex items-center gap-1 overflow-x-auto">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`case-tab-${t.key}`}
                aria-selected={active}
                aria-controls="case-tab-panel"
                onClick={() => changeTab(t.key)}
                className={cn(
                  "relative inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-link/60",
                  active
                    ? "border-link text-ink"
                    : "border-transparent text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                <t.Icon className={cn("h-4 w-4", active ? "text-link" : "text-faint")} strokeWidth={1.9} aria-hidden />
                {t.label}
                {typeof tabCounts[t.key] === "number" ? (
                  <span
                    className={cn(
                      "ml-0.5 rounded px-1 text-[11px] font-semibold leading-[16px] tnum",
                      active ? "bg-accent-soft text-link" : "bg-raised text-muted",
                    )}
                  >
                    {tabCounts[t.key]}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div id="case-tab-panel" role="tabpanel" aria-labelledby={`case-tab-${tab}`} className="mt-5">
        {/* ------------------------------------------------------------ REVIEW */}
        {tab === "review" ? (
          <div className="space-y-5">
            {detail.latest_outcome ? <OutcomeBanner outcome={detail.latest_outcome} /> : null}

            {detail.pending_recommendation ? (
              <PendingBanner rec={detail.pending_recommendation} heldPaise={held} />
            ) : !detail.latest_outcome && detail.active_hold ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-line bg-raised/70 px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" aria-hidden />
                <p>
                  No decision has been recorded on this case yet. Review the proof below, then{" "}
                  {detail.role === "analyst"
                    ? "submit a recommendation for an approver."
                    : detail.role === "approver"
                      ? "wait for an analyst to send a recommendation. Only recommendations can be approved."
                      : "add a comment or direct the hold to continue."}
                </p>
              </div>
            ) : null}

            <div className="grid gap-4 xl:grid-cols-[350px_minmax(0,1fr)] xl:items-start">
              <div className="space-y-4">
                {hold ? (
                  <WhyThisAmount hold={hold} caseId={c.id} showTrailLink />
                ) : (
                  <section className="card p-4 sm:p-5">
                    <p className="label-caps text-[10.5px]">Why this amount</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">No hold is recorded on this case, so there is no amount to explain.</p>
                  </section>
                )}
                <section className="card p-4 sm:p-5" aria-labelledby="case-deadlines-heading">
                  <h2 id="case-deadlines-heading" className="text-[14px] font-semibold tracking-[-0.01em] text-ink">
                    Deadline policy applied
                  </h2>
                  <dl className="mt-2.5 space-y-2 text-[12.5px]">
                    {detail.deadlines.length > 0 ? (
                      detail.deadlines.map((d) => (
                        <div key={d.key} className="flex items-start justify-between gap-3">
                          <dt className="text-muted">
                            <span className="block font-medium text-ink">{DEADLINE_LABEL[d.key] ?? titleCase(d.key)}</span>
                            <span className="block text-[11.5px] tnum">{formatDateLong(d.due_at)}</span>
                          </dt>
                          <dd className="shrink-0">
                            <DeadlineBadge deadline={d} />
                          </dd>
                        </div>
                      ))
                    ) : (
                      <p className="text-muted">No deadlines apply because no hold is recorded.</p>
                    )}
                  </dl>
                  <p className="mt-3 border-t border-line pt-2.5 text-[11.5px] leading-relaxed text-muted tnum">
                    Policy: reply within {detail.policy.response_days} days · decide within{" "}
                    {detail.policy.decision_after_response_days} days after a reply or {detail.policy.decision_no_response_days} days
                    without one · hold up to {detail.policy.max_hold_days} days.
                  </p>
                </section>
              </div>

              <div className="min-w-0 space-y-5">
                {detail.role === "analyst" ? <AnalystPanel detail={detail} onUpdated={handleUpdated} /> : null}
                {detail.role === "approver" ? (
                  detail.pending_recommendation ? (
                    <ApproverDecisionPanel detail={detail} onUpdated={handleUpdated} />
                  ) : !detail.latest_outcome || detail.active_hold ? (
                    <section className="card p-4 sm:p-5" aria-labelledby="approver-idle-heading">
                      <p className="label-caps flex items-center gap-1.5 text-[10.5px]">
                        <ClipboardCheck className="h-3.5 w-3.5" aria-hidden />
                        Approver
                      </p>
                      <h2 id="approver-idle-heading" className="mt-0.5 text-[16px] font-semibold tracking-[-0.01em] text-ink">
                        {detail.latest_outcome ? "The latest decision on this case is recorded" : "Nothing is waiting for your decision"}
                      </h2>
                      <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-muted">
                        {detail.latest_outcome
                          ? `The outcome above is final and the account holder can read it. No recommendation is waiting for you. If the bank later needs to change what is still held, a new recommendation from an analyst will appear here with the evidence they relied on.`
                          : "An analyst has not sent a recommendation on this case yet. You can read the proof and the money trail now. When a recommendation arrives, it will appear here with the evidence the analyst relied on."}
                      </p>
                    </section>
                  ) : null
                ) : null}
                {detail.role === "police" ? (
                  <>
                    {detail.pending_recommendation ? (
                      <div className="flex items-start gap-2.5 rounded-md border border-line bg-raised/70 px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" aria-hidden />
                        <p>
                          A bank recommendation is waiting for an approver. It is not a decision; the bank&apos;s decision will appear on the
                          holder&apos;s page.
                        </p>
                      </div>
                    ) : null}
                    <PoliceDirectionPanel detail={detail} onUpdated={handleUpdated} />
                  </>
                ) : null}
              </div>
            </div>

            <ProofReview docs={detail.documents} proof={detail.proof} holderRespondedAt={c.holder_responded_at} />

            <RecommendationHistory recommendations={detail.recommendations} heldPaise={held} />
          </div>
        ) : null}

        {/* ------------------------------------------------------------- TRAIL */}
        {tab === "trail" ? (
          trailStatus === "error" && !showTrail ? (
            <ErrorPanel
              title="The money trail could not be loaded"
              body={trailError || "The replay did not return a result. Nothing has been changed."}
              onRetry={() => setTrailNonce((n) => n + 1)}
            />
          ) : !showTrail ? (
            <TrailSkeleton />
          ) : (
            <MoneyTrail view={trail} />
          )
        ) : null}

        {/* ---------------------------------------------------------- TIMELINE */}
        {tab === "timeline" ? (
          <div className="max-w-[960px]">
            <CaseTimeline caseId={c.id} events={detail.events} onEventsChange={handleEvents} />
          </div>
        ) : null}

        {/* ------------------------------------------------------------- AUDIT */}
        {tab === "audit" ? (
          <div className="max-w-[980px] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">Audit log for {c.case_number}</h2>
                <p className="mt-0.5 max-w-[72ch] text-[13px] leading-relaxed text-muted">
                  Append-only record of every action on this case. Newest first. Entries cannot be edited or deleted, and each one is
                  chained to the entry before it.
                </p>
              </div>
              <Badge tone="neutral" className="shrink-0">
                Read-only
              </Badge>
            </div>

            {auditStatus === "loading" && !audit ? (
              <div className="space-y-2" aria-busy="true" aria-label="Loading audit log">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="card space-y-2.5 p-4">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="ml-auto h-4 w-16" />
                    </div>
                    <Skeleton className="h-3.5 w-64" />
                    <Skeleton className="h-4 w-72" />
                  </div>
                ))}
              </div>
            ) : auditStatus === "error" && !audit ? (
              <ErrorPanel
                title="The audit log could not be loaded"
                body={auditError || "Nothing has been changed. Try again."}
                onRetry={() => setAuditNonce((n) => n + 1)}
              />
            ) : audit ? (
              <>
                <ChainBanner valid={audit.chain_valid} />
                <div className="flex items-center justify-between gap-3 text-[12px] text-muted">
                  <span className="tnum">
                    {audit.entries.length} entr{audit.entries.length === 1 ? "y" : "ies"} on this case
                  </span>
                  <span>Stored read-only · verified by hash chain</span>
                </div>
                <AuditList entries={audit.entries} />
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function CaseSkeleton() {
  return (
    <div className="animate-fade-in" aria-busy="true" aria-label="Loading case">
      <Skeleton className="h-4 w-32" />
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-5 w-24" />
      </div>
      <Skeleton className="mt-3 h-8 w-full max-w-[520px]" />
      <Skeleton className="mt-3 h-4 w-full max-w-[720px]" />
      <Skeleton className="mt-1.5 h-4 w-2/3 max-w-[520px]" />
      <div className="card mt-5 grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="mt-6 flex gap-5 border-b border-line pb-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-5 w-20" />
        ))}
      </div>
      <div className="mt-5 grid gap-4 xl:grid-cols-[350px_minmax(0,1fr)]">
        <div className="card space-y-3 p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-6 w-48" />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
        <div className="card space-y-3 p-5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-full" />
          <div className="grid gap-2 sm:grid-cols-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

function TrailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading money trail">
      <div className="card grid gap-5 p-5 sm:grid-cols-[1.1fr_2fr]">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-3 w-52" />
        </div>
        <div className="grid grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </div>
      </div>
      <div className="card overflow-hidden">
        <div className="border-b border-line px-5 py-3.5">
          <Skeleton className="h-4 w-36" />
        </div>
        <div className="doc-stage flex h-[420px] items-center justify-center">
          <div className="flex items-center gap-3 sm:gap-6">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[92px] w-[150px] rounded-lg sm:w-[200px]" />
            ))}
          </div>
        </div>
      </div>
      <div className="card space-y-3 p-5">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-full max-w-[640px]" />
        <Skeleton className="h-4 w-full max-w-[520px]" />
      </div>
    </div>
  );
}
