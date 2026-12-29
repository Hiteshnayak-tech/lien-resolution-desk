import { Link } from "react-router-dom";
import { ArrowUpRight, Calculator, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { HoldInfo } from "@/lib/types";
import { cn, formatINR } from "@/lib/utils";

function Row({
  label,
  sub,
  value,
  strong,
  muted,
  className,
}: {
  label: string;
  sub?: string;
  value: number;
  strong?: boolean;
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-1.5", className)}>
      <div className="min-w-0">
        <p className={cn("text-[13px] leading-snug", strong ? "font-semibold text-ink" : "text-muted")}>{label}</p>
        {sub ? <p className="mt-0.5 text-[11.5px] leading-snug text-faint">{sub}</p> : null}
      </div>
      <p
        className={cn(
          "shrink-0 whitespace-nowrap text-right tnum",
          strong ? "text-[16px] font-semibold tracking-[-0.01em] text-ink" : "text-[13.5px] font-medium",
          muted ? "text-muted" : !strong && "text-ink",
        )}
      >
        {formatINR(value)}
      </p>
    </div>
  );
}

/**
 * Plain arithmetic answering "why is this much held?" using only the hold record:
 * traced money ≤ account balance, held = initially held − released, usable = balance − held.
 */
export function WhyThisAmount({
  hold,
  caseId,
  showTrailLink = true,
  className,
  id,
}: {
  hold: HoldInfo;
  caseId: string;
  showTrailLink?: boolean;
  className?: string;
  id?: string;
}) {
  const traceable = hold.traceable_balance_paise ?? hold.traced_amount_paise;
  const held = hold.amount_held_paise;
  const released = hold.amount_released_paise;
  const initial = Math.max(hold.traced_amount_paise, held + released);
  const capped = traceable < hold.total_balance_paise;
  const statusNote =
    hold.status === "released"
      ? "This hold has been released in full."
      : hold.status === "partially_released" || released > 0
        ? "Part of this hold has been released. The rest stays held."
        : "This hold is active.";

  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={cn("card scroll-mt-24 p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="label-caps flex items-center gap-1.5">
            <Calculator className="h-3.5 w-3.5" aria-hidden />
            Why this amount
          </p>
          <h2 id={id ? `${id}-title` : undefined} className="mt-1 text-[16px] font-semibold tracking-[-0.01em] text-ink">
            {formatINR(held)} held of {formatINR(hold.total_balance_paise)}
          </h2>
        </div>
        <Badge tone={held === 0 ? "ok" : "info"} className="shrink-0">
          <ShieldCheck className="h-3 w-3" aria-hidden />
          {held === 0 ? "Released" : hold.status === "partially_released" || released > 0 ? "Partly held" : "Active hold"}
        </Badge>
      </div>

      <div className="mt-3 divide-y divide-line border-y border-line">
        <Row
          label="Fraud money traced into this account"
          sub="Added up from the traced payment packets"
          value={traceable}
        />
        <Row
          label="Account balance in the traced replay"
          sub="Includes the holder's own clean money"
          value={hold.total_balance_paise}
        />
        <Row
          label="Held when the hold was placed"
          sub={capped ? "Capped at the traced fraud money, not the whole balance" : "Equal to the traced fraud money in the account"}
          value={initial}
          strong
        />
        {released > 0 ? <Row label="Released since then" value={released} /> : null}
        <Row label="On hold now" value={held} strong />
        <Row
          label="Usable by the holder now"
          sub="Balance that is not on hold"
          value={hold.usable_balance_paise}
        />
      </div>

      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
        {statusNote} The bank cannot hold more than the fraud money traced into this account. The holder's own money (for
        example, earlier sales or salary) stays usable.
      </p>

      {showTrailLink ? (
        <Link
          to={`/console/cases/${caseId}?tab=trail`}
          className="link mt-3 inline-flex items-center gap-1 text-[13px]"
        >
          See how the money moved
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      ) : null}
    </section>
  );
}
