import { useEffect, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Building2,
  Info,
  Landmark,
  Maximize,
  ScanSearch,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import type { TracingEdge, TracingNode, TracingView } from "@/lib/types";
import { cn, formatDate, formatINR, formatTime } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Layout constants                                                           */
/* -------------------------------------------------------------------------- */

const NODE_W = 232;
const NODE_H = 104;
const ROW_STEP = 132;
const COL_STEP = 368;
const PAD = 22;
const COL_GAP = COL_STEP - NODE_W;

const ENTITY_META: Record<TracingNode["entity_type"], { label: string; Icon: typeof Landmark }> = {
  victim: { label: "Fraud victim", Icon: UserRound },
  intermediary: { label: "Pass-through account", Icon: Landmark },
  beneficiary: { label: "Receiving account", Icon: Store },
  external: { label: "Outside account", Icon: Building2 },
  cash: { label: "Cash withdrawal", Icon: Banknote },
};

type Selection = { kind: "node" | "edge"; id: string } | null;
type EdgeTone = "tainted" | "mixed" | "clean";
type EdgeKind = "forward" | "loop" | "back";

interface TrailNodeData extends Record<string, unknown> {
  node: TracingNode;
  selected: boolean;
  leftCount: number;
  rightCount: number;
}
type TrailNode = Node<TrailNodeData, "trail">;

interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TrailEdgeData extends Record<string, unknown> {
  edge: TracingEdge;
  tone: EdgeTone;
  kind: EdgeKind;
  lane: number;
  label: LabelBox;
  showLabel: boolean;
  dim: boolean;
  selected: boolean;
}
type TrailEdge = Edge<TrailEdgeData, "trail">;

/* -------------------------------------------------------------------------- */
/* Ports, layout, geometry                                                    */
/* -------------------------------------------------------------------------- */

/** Vertical offset (from the card's middle) for port `index` of `count` ports on one side. */
function portOffset(index: number, count: number): number {
  if (count <= 1) return 0;
  const step = Math.min(11, 64 / (count - 1));
  return (index - (count - 1) / 2) * step;
}

function positionNodes(nodes: TracingNode[]): Map<string, { x: number; y: number }> {
  const layers = new Map<number, TracingNode[]>();
  for (const n of nodes) {
    const list = layers.get(n.layer) ?? [];
    list.push(n);
    layers.set(n.layer, list);
  }
  for (const list of layers.values()) list.sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
  const tallest = Math.max(0, ...Array.from(layers.values()).map((l) => l.length * NODE_H + (l.length - 1) * (ROW_STEP - NODE_H)));
  const pos = new Map<string, { x: number; y: number }>();
  for (const [layer, list] of layers) {
    const height = list.length * NODE_H + (list.length - 1) * (ROW_STEP - NODE_H);
    const offset = (tallest - height) / 2;
    list.forEach((n, i) => {
      pos.set(n.id, { x: PAD + layer * COL_STEP, y: PAD + offset + i * ROW_STEP });
    });
  }
  return pos;
}

interface Geo {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
}

function edgeGeo(kind: EdgeKind, sx: number, sy: number, tx: number, ty: number, lane: number): Geo {
  if (kind === "forward") {
    const dx = Math.max(1, tx - sx);
    const reach = Math.max(26, Math.min(dx * 0.5, 170));
    const shift = lane * 18;
    return { x0: sx, y0: sy, x1: sx + reach, y1: sy + shift, x2: tx - reach, y2: ty + shift, x3: tx, y3: ty };
  }
  const clamped = Math.min(lane, 3);
  const bulge = kind === "loop" ? 46 + clamped * 26 : 96 + clamped * 26;
  return { x0: sx, y0: sy, x1: sx + bulge, y1: sy, x2: tx + bulge, y2: ty, x3: tx, y3: ty };
}

function cubic(g: Geo, axis: "x" | "y", t: number): number {
  const u = 1 - t;
  const p0 = axis === "x" ? g.x0 : g.y0;
  const p1 = axis === "x" ? g.x1 : g.y1;
  const p2 = axis === "x" ? g.x2 : g.y2;
  const p3 = axis === "x" ? g.x3 : g.y3;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function geoPath(g: Geo): string {
  return `M${g.x0},${g.y0} C${g.x1},${g.y1} ${g.x2},${g.y2} ${g.x3},${g.y3}`;
}

function labelTexts(edge: TracingEdge, tone: EdgeTone): { top: string; bottom: string | null } {
  if (tone === "clean") return { top: `${formatINR(edge.amount_paise)} clean`, bottom: null };
  if (tone === "mixed") return { top: formatINR(edge.tainted_amount_paise), bottom: `of ${formatINR(edge.amount_paise)}` };
  return { top: formatINR(edge.tainted_amount_paise), bottom: null };
}

/** Approximate rendered text width (px) for IBM Plex Sans at the label sizes used below. */
function measureText(text: string, px: number): number {
  let w = 0;
  for (const ch of text) {
    if (ch >= "0" && ch <= "9") w += 0.6 * px;
    else if (ch === "₹") w += 0.51 * px;
    else if (ch === "," || ch === "." || ch === " ") w += 0.28 * px;
    else if (ch === "i" || ch === "l" || ch === "f" || ch === "t") w += 0.36 * px;
    else w += 0.5 * px;
  }
  return w;
}

function labelDims(edge: TracingEdge, tone: EdgeTone): { w: number; h: number } {
  const { top, bottom } = labelTexts(edge, tone);
  const text = Math.max(measureText(top, 11), bottom ? measureText(bottom, 10) : 0);
  // +17 covers the 6px side padding, 1px borders and a little slack.
  return { w: Math.ceil(text + 17), h: bottom ? 33 : 20 };
}

/* -------------------------------------------------------------------------- */
/* Base graph (positions, ports, label placement)                             */
/* -------------------------------------------------------------------------- */

interface BaseGraph {
  nodes: TrailNode[];
  edges: TrailEdge[];
}

function buildBase(view: TracingView): BaseGraph {
  const pos = positionNodes(view.nodes);
  const nodeById = new Map(view.nodes.map((n) => [n.id, n]));
  const centerY = (id: string) => (pos.get(id)?.y ?? 0) + NODE_H / 2;

  // Edges in chronological order, lanes per undirected pair.
  const ordered = [...view.edges].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.id.localeCompare(b.id));
  const laneCount = new Map<string, number>();
  const meta = ordered.map((e) => {
    const pairKey = [e.from_account, e.to_account].sort().join("|");
    const lane = laneCount.get(pairKey) ?? 0;
    laneCount.set(pairKey, lane + 1);
    const fl = nodeById.get(e.from_account)?.layer ?? 0;
    const tl = nodeById.get(e.to_account)?.layer ?? 0;
    const kind: EdgeKind = tl > fl ? "forward" : tl === fl ? "loop" : "back";
    const tone: EdgeTone = e.tainted_amount_paise > 0 ? (e.clean_amount_paise > 0 ? "mixed" : "tainted") : "clean";
    return { e, lane, kind, tone };
  });

  // Right side of each card carries outgoing transfers plus "returns" (same-layer or backward targets).
  // Left side carries only incoming forward transfers.
  interface Attach {
    edgeId: string;
    role: "out" | "in" | "ret";
    otherY: number;
    at: string;
  }
  const right = new Map<string, Attach[]>();
  const left = new Map<string, Attach[]>();
  const push = (map: Map<string, Attach[]>, id: string, a: Attach) => {
    const list = map.get(id) ?? [];
    list.push(a);
    map.set(id, list);
  };
  for (const m of meta) {
    push(right, m.e.from_account, { edgeId: m.e.id, role: "out", otherY: centerY(m.e.to_account), at: m.e.occurred_at });
    if (m.kind === "forward") {
      push(left, m.e.to_account, { edgeId: m.e.id, role: "in", otherY: centerY(m.e.from_account), at: m.e.occurred_at });
    } else {
      push(right, m.e.to_account, { edgeId: m.e.id, role: "ret", otherY: centerY(m.e.from_account), at: m.e.occurred_at });
    }
  }
  const sortAttach = (a: Attach, b: Attach) => a.otherY - b.otherY || a.at.localeCompare(b.at) || a.edgeId.localeCompare(b.edgeId) || a.role.localeCompare(b.role);
  for (const list of right.values()) list.sort(sortAttach);
  for (const list of left.values()) list.sort(sortAttach);

  interface Slot {
    index: number;
    count: number;
  }
  const outSlot = new Map<string, Slot>();
  const retSlot = new Map<string, Slot>();
  const inSlot = new Map<string, Slot>();
  for (const list of right.values()) {
    list.forEach((a, i) => {
      const slot = { index: i, count: list.length };
      if (a.role === "out") outSlot.set(a.edgeId, slot);
      else if (a.role === "ret") retSlot.set(a.edgeId, slot);
    });
  }
  for (const list of left.values()) {
    list.forEach((a, i) => inSlot.set(a.edgeId, { index: i, count: list.length }));
  }

  // Anchor coordinates (in flow space) for each end of each edge.
  function anchors(e: TracingEdge, kind: EdgeKind) {
    const from = pos.get(e.from_account) ?? { x: 0, y: 0 };
    const to = pos.get(e.to_account) ?? { x: 0, y: 0 };
    const os = outSlot.get(e.id) ?? { index: 0, count: 1 };
    const sx = from.x + NODE_W;
    const sy = from.y + NODE_H / 2 + portOffset(os.index, os.count);
    if (kind === "forward") {
      const is = inSlot.get(e.id) ?? { index: 0, count: 1 };
      return { sx, sy, tx: to.x, ty: to.y + NODE_H / 2 + portOffset(is.index, is.count) };
    }
    const rs = retSlot.get(e.id) ?? { index: 0, count: 1 };
    return { sx, sy, tx: to.x + NODE_W, ty: to.y + NODE_H / 2 + portOffset(rs.index, rs.count) };
  }

  // Label placement. Amount tags ride on their own curve, sliding along it until they sit clear of
  // every other tag. Candidates nearest the middle of the curve are tried first.
  const T_SAMPLES = [
    0.5, 0.46, 0.54, 0.42, 0.58, 0.38, 0.62, 0.34, 0.66, 0.3, 0.7, 0.26, 0.74, 0.22, 0.78, 0.18, 0.82, 0.14, 0.86, 0.1, 0.9,
  ];

  interface LabelInput {
    edge: TracingEdge;
    kind: EdgeKind;
    lane: number;
    geo: Geo;
    dims: { w: number; h: number };
    candidates: LabelBox[];
  }

  function labelCandidates(geo: Geo, kind: EdgeKind, dims: { w: number; h: number }): LabelBox[] {
    const out: LabelBox[] = [];
    for (const t of T_SAMPLES) {
      const x = cubic(geo, "x", t);
      const y = cubic(geo, "y", t);
      const left = x - dims.w / 2;
      const right = x + dims.w / 2;
      if (kind === "forward") {
        // Stay inside the column gap, clear of both account cards.
        if (left < geo.x0 + 5 || right > geo.x3 - 5) continue;
      } else if (kind === "loop") {
        // Loop arcs live in the gap to the right of the source card.
        if (left < geo.x0 + 6) continue;
        if (right > geo.x0 + COL_GAP - 2) continue;
      }
      out.push({ x, y, w: dims.w, h: dims.h });
    }
    return out;
  }

  const labelInputs: LabelInput[] = meta.map((m) => {
    const a = anchors(m.e, m.kind);
    const geo = edgeGeo(m.kind, a.sx, a.sy, a.tx, a.ty, m.lane);
    const dims = labelDims(m.e, m.tone);
    return { edge: m.e, kind: m.kind, lane: m.lane, geo, dims, candidates: labelCandidates(geo, m.kind, dims) };
  });

  // Loops first (they have the least lateral room), then forward edges from flattest to steepest
  // (a steep curve has more room to slide a tag along it), then backward arcs.
  const labelOrder = [...labelInputs].sort((a, b) => {
    const rank = (k: EdgeKind) => (k === "loop" ? 0 : k === "forward" ? 1 : 2);
    const ra = rank(a.kind);
    const rb = rank(b.kind);
    if (ra !== rb) return ra - rb;
    if (a.kind === "loop") {
      if (a.lane !== b.lane) return a.lane - b.lane;
    } else if (a.kind === "forward") {
      const spread = Math.abs(a.geo.y3 - a.geo.y0) - Math.abs(b.geo.y3 - b.geo.y0);
      if (Math.abs(spread) > 0.5) return spread;
    }
    return a.edge.occurred_at.localeCompare(b.edge.occurred_at) || a.edge.id.localeCompare(b.edge.id);
  });

  const placed: LabelBox[] = [];
  const collides = (c: LabelBox) =>
    placed.some((b) => Math.abs(b.x - c.x) < (b.w + c.w) / 2 + 5 && Math.abs(b.y - c.y) < (b.h + c.h) / 2 + 4);
  const overlapArea = (c: LabelBox) =>
    placed.reduce((sum, b) => {
      const ox = Math.min(b.x + b.w / 2 + 5, c.x + c.w / 2 + 5) - Math.max(b.x - b.w / 2 - 5, c.x - c.w / 2 - 5);
      const oy = Math.min(b.y + b.h / 2 + 4, c.y + c.h / 2 + 4) - Math.max(b.y - b.h / 2 - 4, c.y - c.h / 2 - 4);
      return sum + (ox > 0 && oy > 0 ? ox * oy : 0);
    }, 0);

  const labelById = new Map<string, LabelBox>();
  for (const item of labelOrder) {
    const pool =
      item.candidates.length > 0
        ? item.candidates
        : [{ x: cubic(item.geo, "x", 0.5), y: cubic(item.geo, "y", 0.5), w: item.dims.w, h: item.dims.h }];
    let chosen = pool.find((c) => !collides(c));
    if (!chosen) {
      // No completely clear spot: take the least-overlapping one, breaking ties by earlier order.
      let bestScore = Infinity;
      for (const c of pool) {
        const score = overlapArea(c);
        if (score < bestScore - 0.5) {
          bestScore = score;
          chosen = c;
        }
      }
    }
    const box = chosen ?? pool[0];
    placed.push(box);
    labelById.set(item.edge.id, box);
  }

  const nodes: TrailNode[] = view.nodes.map((n) => {
    const p = pos.get(n.id) ?? { x: PAD, y: PAD };
    return {
      id: n.id,
      type: "trail",
      position: p,
      data: {
        node: n,
        selected: false,
        leftCount: left.get(n.id)?.length ?? 0,
        rightCount: right.get(n.id)?.length ?? 0,
      },
      width: NODE_W,
      draggable: false,
      connectable: false,
      selected: false,
      zIndex: n.is_hold_target ? 2 : 1,
    } satisfies TrailNode;
  });

  const edges: TrailEdge[] = meta.map((m) => {
    const tone = m.tone;
    return {
      id: m.e.id,
      source: m.e.from_account,
      target: m.e.to_account,
      sourceHandle: `out-${outSlot.get(m.e.id)?.index ?? 0}`,
      targetHandle: m.kind === "forward" ? `in-${inSlot.get(m.e.id)?.index ?? 0}` : `ret-${retSlot.get(m.e.id)?.index ?? 0}`,
      type: "trail",
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: tone === "clean" ? "rgb(var(--line-strong))" : "rgb(var(--link))",
        width: 13,
        height: 13,
      },
      data: {
        edge: m.e,
        tone,
        kind: m.kind,
        lane: m.lane,
        label: labelById.get(m.e.id) ?? { x: 0, y: 0, w: 0, h: 0 },
        showLabel: true,
        dim: false,
        selected: false,
      },
      zIndex: tone === "clean" ? 0 : 4 - Math.min(m.lane, 3),
      className: "cursor-pointer",
      selected: false,
    } satisfies TrailEdge;
  });

  return { nodes, edges };
}

/* -------------------------------------------------------------------------- */
/* Custom node                                                                */
/* -------------------------------------------------------------------------- */

function TrailNodeCard({ data }: NodeProps<TrailNode>) {
  const { node, selected, leftCount, rightCount } = data;
  const meta = ENTITY_META[node.entity_type] ?? ENTITY_META.external;
  const Icon = meta.Icon;
  const internal = node.entity_type === "intermediary" || node.entity_type === "beneficiary" || node.is_hold_target;

  return (
    <div
      className={cn(
        "relative rounded-lg border bg-surface px-3 py-2.5 transition-[border-color,box-shadow] duration-150",
        selected
          ? "border-link ring-2 ring-link ring-offset-2 ring-offset-canvas"
          : node.is_hold_target
            ? "border-link/80 hover:border-link"
            : "border-line-strong hover:border-link/60",
        node.entity_type === "cash" && !selected && "border-dashed",
      )}
    >
      {Array.from({ length: leftCount }).map((_, i) => (
        <Handle
          key={`in-${i}`}
          type="target"
          position={Position.Left}
          id={`in-${i}`}
          isConnectable={false}
          style={{ top: `calc(50% + ${portOffset(i, leftCount)}px)` }}
        />
      ))}
      {Array.from({ length: rightCount }).map((_, i) => (
        <Handle
          key={`out-${i}`}
          type="source"
          position={Position.Right}
          id={`out-${i}`}
          isConnectable={false}
          style={{ top: `calc(50% + ${portOffset(i, rightCount)}px)` }}
        />
      ))}
      {Array.from({ length: rightCount }).map((_, i) => (
        <Handle
          key={`ret-${i}`}
          type="target"
          position={Position.Right}
          id={`ret-${i}`}
          isConnectable={false}
          style={{ top: `calc(50% + ${portOffset(i, rightCount)}px)` }}
        />
      ))}

      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
          <Icon className="h-3 w-3 shrink-0" aria-hidden />
          <span className="truncate">{meta.label}</span>
        </span>
        {node.is_hold_target ? (
          <span className="inline-flex shrink-0 items-center text-link" title="The hold is placed on this account">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">Hold placed on this account</span>
          </span>
        ) : null}
      </div>

      <p className="mt-1 truncate text-[13px] font-semibold leading-[18px] text-ink" title={node.name}>
        {node.name}
      </p>
      <p className="truncate text-[11px] leading-[16px] text-muted tnum">
        {node.account_number_masked ? `${node.account_number_masked} · ` : ""}
        {node.bank_name || "Bank not recorded"}
      </p>

      <div className="mt-2 flex h-[22px] items-center justify-between gap-2 border-t border-line pt-1.5">
        {internal ? (
          <>
            <span className={cn("truncate text-[11.5px] font-medium leading-[16px] tnum", node.traceable_paise > 0 ? "text-ink" : "text-faint")}>
              {node.traceable_paise > 0 ? (
                <>
                  <span className="text-muted">Traced </span>
                  {formatINR(node.traceable_paise)}
                </>
              ) : (
                "No traced money left"
              )}
            </span>
            {node.held_paise > 0 ? (
              <span className="shrink-0 rounded bg-accent px-1.5 py-0.5 text-[10.5px] font-semibold leading-[15px] text-accent-ink tnum">
                {formatINR(node.held_paise)} held
              </span>
            ) : node.released_paise > 0 ? (
              <span className="shrink-0 rounded bg-ok-soft px-1.5 py-0.5 text-[10.5px] font-semibold leading-[15px] text-ok tnum">
                {formatINR(node.released_paise)} released
              </span>
            ) : node.clean_paise > 0 ? (
              <span className="shrink-0 text-[11px] leading-[16px] text-muted tnum">Clean {formatINR(node.clean_paise)}</span>
            ) : null}
          </>
        ) : node.entity_type === "cash" ? (
          <span className="truncate text-[11.5px] leading-[16px] text-muted">Leaves the banking system</span>
        ) : node.entity_type === "victim" ? (
          <span className="truncate text-[11.5px] leading-[16px] text-muted">Sent the fraud credits</span>
        ) : (
          <span className="truncate text-[11.5px] leading-[16px] text-muted">Outside the traced accounts</span>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Custom edge                                                                */
/* -------------------------------------------------------------------------- */

function TrailEdgeView({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  markerEnd,
  style,
  selected,
}: EdgeProps<TrailEdge>) {
  const tone = data?.tone ?? "clean";
  const lane = data?.lane ?? 0;
  const kind = data?.kind ?? "forward";
  const edge = data?.edge;
  const label = data?.label;
  const showLabel = data?.showLabel ?? true;
  const dim = data?.dim ?? false;

  if (!edge || !label) return null;

  const geo = edgeGeo(kind, sourceX, sourceY, targetX, targetY, lane);
  const path = geoPath(geo);

  const tainted = tone !== "clean";
  const color = tainted ? "rgb(var(--link))" : "rgb(var(--line-strong))";
  const weight =
    tone === "tainted"
      ? 1.8 + 1.7 * Math.sqrt(edge.tainted_amount_paise / Math.max(1, edge.tainted_amount_paise + edge.clean_amount_paise))
      : tone === "mixed"
        ? 2.1
        : 1.5;
  const texts = labelTexts(edge, tone);

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: color,
          strokeWidth: selected ? weight + 0.9 : weight,
          strokeDasharray: tone === "mixed" ? "6 4" : tone === "clean" ? "1.5 4" : undefined,
          strokeLinecap: "round",
          opacity: dim ? 0.42 : 1,
          transition: "opacity 140ms ease, stroke-width 140ms ease",
        }}
      />
      {showLabel ? (
        <EdgeLabelRenderer>
          <div
            style={{ transform: `translate(-50%, -50%) translate(${label.x}px, ${label.y}px)` }}
            className={cn(
              "pointer-events-none absolute select-none whitespace-nowrap rounded border px-1.5 py-0.5 text-center text-[11px] leading-[14px] tnum",
              tainted ? "border-link/35 bg-surface text-ink" : "border-line bg-surface text-muted",
              selected && "border-link bg-surface ring-2 ring-link/45",
              dim && "opacity-60",
            )}
          >
            <span className={cn("block font-semibold", !tainted && "font-medium text-muted")}>{texts.top}</span>
            {texts.bottom ? <span className="block text-[10px] font-medium leading-[13px] text-muted">{texts.bottom}</span> : null}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

const nodeTypes = { trail: TrailNodeCard };
const edgeTypes = { trail: TrailEdgeView };

/* -------------------------------------------------------------------------- */
/* Inspector                                                                  */
/* -------------------------------------------------------------------------- */

function PathChain({
  packet,
  nameOf,
  txOf,
  internal,
}: {
  packet: TracingNode["packets"][number];
  nameOf: (id: string) => string;
  txOf: (id: string) => TracingEdge | undefined;
  internal: boolean;
}) {
  const origin = txOf(packet.origin_transaction_id);
  return (
    <li className="rounded-md border border-line bg-surface px-3 py-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="text-[13.5px] font-semibold text-ink tnum">{formatINR(packet.amount_paise)}</p>
        <p className="text-right text-[11.5px] leading-snug text-muted tnum">
          from a fraud credit of {formatINR(packet.origin_amount_paise)}
          {origin ? ` (${origin.reference})` : ""}
        </p>
      </div>
      <ol className="mt-2 space-y-1.5 border-l border-line pl-3">
        {packet.path.map((step, i) => {
          const tx = txOf(step.transaction_id);
          const last = i === packet.path.length - 1;
          return (
            <li key={`${step.transaction_id}-${i}`} className="relative">
              <span
                className={cn(
                  "absolute -left-[17px] top-[6px] h-2 w-2 rounded-full border-2 border-surface",
                  last ? "bg-link" : "bg-line-strong",
                )}
                aria-hidden
              />
              <p className={cn("text-[12.5px] leading-snug", last ? "font-semibold text-ink" : "font-medium text-ink")}>
                {nameOf(step.account_id)}
              </p>
              <p className="text-[11.5px] leading-snug text-muted tnum">
                {tx ? `${tx.reference} · ${tx.channel.toUpperCase()}` : step.transaction_id} · {formatDate(step.at)} ·{" "}
                {formatINR(step.amount_paise)} moved
              </p>
            </li>
          );
        })}
      </ol>
      {!internal ? (
        <p className="mt-2 text-[11.5px] text-faint">This account is outside the traced books, so only the transfer out is shown.</p>
      ) : null}
    </li>
  );
}

function NodeInspector({ node, view }: { node: TracingNode; view: TracingView }) {
  const meta = ENTITY_META[node.entity_type] ?? ENTITY_META.external;
  const Icon = meta.Icon;
  const internal = node.entity_type === "intermediary" || node.entity_type === "beneficiary" || node.is_hold_target;
  const nodeMap = new Map(view.nodes.map((n) => [n.id, n]));
  const txMap = new Map(view.edges.map((e) => [e.id, e]));
  const nameOf = (id: string) => nodeMap.get(id)?.name ?? id;
  const txOf = (id: string) => txMap.get(id);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label-caps flex items-center gap-1.5 text-[10.5px]">
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {meta.label}
          </p>
          <h3 className="mt-1 text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">{node.name}</h3>
          <p className="mt-0.5 text-[12.5px] text-muted tnum">
            {node.account_number_masked ? `${node.account_number_masked} · ` : ""}
            {node.bank_name || "Bank not recorded"}
          </p>
        </div>
        {node.is_hold_target ? (
          <Badge tone="info" className="shrink-0">
            <ShieldCheck className="h-3 w-3" aria-hidden />
            Hold placed on this account
          </Badge>
        ) : null}
      </div>

      {internal ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-y border-line py-3 sm:grid-cols-4">
          <div>
            <dt className="label-caps text-[10px]">Balance</dt>
            <dd className="mt-0.5 text-[13.5px] font-medium text-ink tnum">{formatINR(node.balance_paise)}</dd>
          </div>
          <div>
            <dt className="label-caps text-[10px]">Traced money here</dt>
            <dd className="mt-0.5 text-[13.5px] font-medium text-ink tnum">{formatINR(node.traceable_paise)}</dd>
          </div>
          <div>
            <dt className="label-caps text-[10px]">Clean money here</dt>
            <dd className="mt-0.5 text-[13.5px] font-medium text-ink tnum">{formatINR(node.clean_paise)}</dd>
          </div>
          <div>
            <dt className="label-caps text-[10px]">On hold / released</dt>
            <dd className="mt-0.5 text-[13.5px] font-medium text-ink tnum">
              {formatINR(node.held_paise)}
              {node.released_paise > 0 ? <span className="font-normal text-muted"> / {formatINR(node.released_paise)}</span> : null}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-3 rounded-md border border-line bg-raised px-3 py-2.5 text-[12.5px] leading-relaxed text-muted">
          {node.entity_type === "cash"
            ? "Cash withdrawn from the traced accounts. Once withdrawn it leaves the banking trail and cannot be held by the bank."
            : node.entity_type === "victim"
              ? "The account the fraud credits were first sent from. This is the source of the traced money, not a place it can be held."
              : "This account sits outside the traced books. Money sent here has left the traced accounts."}
        </p>
      )}

      {node.packets.length > 0 ? (
        <div className="mt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <p className="label-caps text-[10.5px]">Traced packets in this account</p>
            <p className="text-[11.5px] text-muted tnum">
              {node.packets.length} packet{node.packets.length === 1 ? "" : "s"} · total {formatINR(node.traceable_paise)}
            </p>
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Each packet is a slice of one fraud credit, followed oldest transfer first. Traced money is spent in the order it arrived, so
            the sum of packets can never exceed what entered as fraud.
          </p>
          <ul className="mt-2 space-y-2">
            {node.packets.map((p, i) => (
              <PathChain key={`${p.origin_transaction_id}-${i}`} packet={p} nameOf={nameOf} txOf={txOf} internal={internal} />
            ))}
          </ul>
        </div>
      ) : internal ? (
        <p className="mt-3 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          No traced fraud money is left in this account in the replay. Transfers below show what moved through it.
        </p>
      ) : null}

      <OutgoingList node={node} view={view} />
    </div>
  );
}

function OutgoingList({ node, view }: { node: TracingNode; view: TracingView }) {
  const incident = view.edges
    .filter((e) => e.from_account === node.id || e.to_account === node.id)
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  if (incident.length === 0) return null;
  return (
    <details className="group mt-3">
      <summary className="cursor-pointer select-none list-none text-[12.5px] font-medium text-link hover:underline">
        <span className="group-open:hidden">
          Show {incident.length} transfer{incident.length === 1 ? "" : "s"} touching this account
        </span>
        <span className="hidden group-open:inline">Hide transfers touching this account</span>
      </summary>
      <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-surface text-[12px]">
        {incident.map((e) => {
          const out = e.from_account === node.id;
          const partly = e.tainted_amount_paise > 0 && e.clean_amount_paise > 0;
          return (
            <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-1.5">
              <span className="min-w-0 text-ink">
                <span className="font-medium">
                  {out ? "To" : "From"} {out ? e.to_name : e.from_name}
                </span>
                <span className="ml-1.5 text-muted tnum">
                  {e.reference} · {formatDate(e.occurred_at)}
                </span>
              </span>
              <span className="shrink-0 text-right tnum">
                <span className="font-medium text-ink">{formatINR(e.amount_paise)}</span>
                <span className="ml-1.5 text-muted">
                  {e.tainted_amount_paise === 0
                    ? "clean"
                    : partly
                      ? `${formatINR(e.tainted_amount_paise)} traced`
                      : "traced"}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function EdgeInspector({ edge }: { edge: TracingEdge }) {
  const partly = edge.tainted_amount_paise > 0 && edge.clean_amount_paise > 0;
  return (
    <div>
      <p className="label-caps text-[10.5px]">Transfer selected</p>
      <h3 className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">
        <span>{edge.from_name}</span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        <span>{edge.to_name}</span>
      </h3>
      <p className="mt-0.5 text-[12.5px] text-muted">
        {edge.description || "Transfer"} · <span className="tnum">{edge.reference}</span> · {edge.channel.toUpperCase()}
      </p>
      <p className="text-[12px] text-muted tnum">
        {formatDate(edge.occurred_at)} at {formatTime(edge.occurred_at)} UTC
      </p>

      <dl className="mt-3 grid grid-cols-3 gap-x-4 border-y border-line py-3">
        <div>
          <dt className="label-caps text-[10px]">Amount moved</dt>
          <dd className="mt-0.5 text-[14px] font-semibold text-ink tnum">{formatINR(edge.amount_paise)}</dd>
        </div>
        <div>
          <dt className="label-caps text-[10px]">Traced fraud money</dt>
          <dd className={cn("mt-0.5 text-[14px] font-semibold tnum", edge.tainted_amount_paise > 0 ? "text-link" : "text-muted")}>
            {formatINR(edge.tainted_amount_paise)}
          </dd>
        </div>
        <div>
          <dt className="label-caps text-[10px]">Clean money</dt>
          <dd className="mt-0.5 text-[14px] font-semibold text-ink tnum">{formatINR(edge.clean_amount_paise)}</dd>
        </div>
      </dl>

      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
        {edge.tainted_amount_paise === 0
          ? "This transfer contains no traced fraud money. It is shown so the account's whole balance can be explained."
          : partly
            ? `Mixed funds: ${formatINR(edge.tainted_amount_paise)} of this ${formatINR(edge.amount_paise)} transfer is traced fraud money and ${formatINR(edge.clean_amount_paise)} is clean. The replay always spends traced money first (FIFO).`
            : "All of this transfer is traced fraud money."}
      </p>
    </div>
  );
}

function EmptyInspector({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-[96px] items-center justify-center gap-2 rounded-md border border-dashed border-line-strong bg-raised/60 px-4 text-center text-[12.5px] text-muted">
      <ScanSearch className="h-4 w-4 shrink-0" aria-hidden />
      {message}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Summary ledger                                                             */
/* -------------------------------------------------------------------------- */

const BAR_COLOR = {
  remaining: "rgb(var(--link))",
  cash: "rgb(var(--link) / 0.45)",
  outside: "rgb(var(--line-strong))",
} as const;

function SummaryLedger({ view }: { view: TracingView }) {
  const traced = view.traced_amount_paise;
  const remaining = view.total_tainted_remaining_paise;
  const cash = view.cash_withdrawn_tainted_paise;
  const outside = Math.max(0, view.dissipated_tainted_paise - cash);
  const pct = (v: number) => (traced > 0 ? Math.max(0, Math.min(100, (v / traced) * 100)) : 0);

  const parts = [
    { key: "remaining" as const, label: "Still in traced accounts", value: remaining },
    { key: "cash" as const, label: "Withdrawn as cash", value: cash },
    { key: "outside" as const, label: "Sent to outside accounts", value: outside },
  ].filter((p) => p.value > 0 || p.key === "remaining");

  const tracedNodes = view.nodes.filter((n) => n.traceable_paise > 0);
  const totals = remaining + cash + outside;
  const conserved = totals === traced;

  return (
    <section className="card overflow-hidden" aria-label="Where the traced money is now">
      <div className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1.05fr_2fr]">
        <div>
          <p className="label-caps text-[10.5px]">Traced fraud money</p>
          <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink tnum">{formatINR(traced)}</p>
          <p className="mt-1.5 max-w-[38ch] text-[12px] leading-relaxed text-muted">
            The total of the reported fraud credits that entered these accounts. Nothing is counted twice.
          </p>
        </div>
        <dl className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-3">
          {parts.map((p) => (
            <div key={p.key} className="min-w-0">
              <dt className="flex items-center gap-1.5 text-[12px] leading-snug text-muted">
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: BAR_COLOR[p.key] }} aria-hidden />
                {p.label}
              </dt>
              <dd className="mt-0.5 text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ink tnum">{formatINR(p.value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="border-t border-line bg-raised/50 px-4 py-3 sm:px-5">
        {traced > 0 ? (
          <div
            className="flex h-2 w-full overflow-hidden rounded-full bg-line"
            role="img"
            aria-label={`Of ${formatINR(traced)} traced, ${formatINR(remaining)} is still in traced accounts, ${formatINR(cash)} was withdrawn as cash, and ${formatINR(outside)} went to outside accounts.`}
          >
            {parts.map((p) => (
              <div key={p.key} className="h-full" style={{ width: `${pct(p.value)}%`, backgroundColor: BAR_COLOR[p.key] }} />
            ))}
          </div>
        ) : null}
        <p className="mt-2.5 text-[12px] leading-relaxed text-muted tnum">
          {formatINR(remaining)} still in accounts + {formatINR(cash + outside)} that left = {formatINR(totals)} of {formatINR(traced)}.
          {conserved ? " Every rupee is accounted for." : " Some entries could not be classified; see the notes below."}
        </p>
        {tracedNodes.length > 0 ? (
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            <span className="font-medium text-ink">Still in accounts:</span>{" "}
            {tracedNodes
              .map((n) => {
                const unheld = n.traceable_paise - n.held_paise;
                if (n.held_paise > 0 && unheld > 0) {
                  return `${formatINR(n.held_paise)} on hold at ${n.name} and ${formatINR(unheld)} traced but not held`;
                }
                if (n.held_paise > 0) return `${formatINR(n.held_paise)} on hold at ${n.name}`;
                return `${formatINR(n.traceable_paise)} traced but not held at ${n.name}`;
              })
              .join(" · ")}
            .
          </p>
        ) : null}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Legend                                                                     */
/* -------------------------------------------------------------------------- */

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11.5px] text-muted">
      <span className="inline-flex items-center gap-1.5">
        <svg width="22" height="8" aria-hidden className="shrink-0">
          <line x1="0" y1="4" x2="22" y2="4" stroke="rgb(var(--link))" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        Traced fraud money
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="22" height="8" aria-hidden className="shrink-0">
          <line x1="0" y1="4" x2="22" y2="4" stroke="rgb(var(--link))" strokeWidth="2.4" strokeDasharray="5 3" />
        </svg>
        Mixed: traced and clean
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="22" height="8" aria-hidden className="shrink-0">
          <line x1="0" y1="4" x2="22" y2="4" stroke="rgb(var(--line-strong))" strokeWidth="1.6" strokeDasharray="1.5 3.5" strokeLinecap="round" />
        </svg>
        Clean money
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Board                                                                      */
/* -------------------------------------------------------------------------- */

function TrailBoard({ view }: { view: TracingView }) {
  const rf = useReactFlow();
  const [narrow, setNarrow] = useState<boolean>(() => (typeof window !== "undefined" ? window.matchMedia("(max-width: 640px)").matches : false));
  const [selection, setSelection] = useState<Selection>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Reset selection when a different case is loaded.
  useEffect(() => {
    setSelection(null);
  }, [view.case_id]);

  const graph = useMemo(() => buildBase(view), [view]);
  const defaultSelection = useMemo<Selection>(() => {
    const target = view.nodes.find((n) => n.is_hold_target) ?? view.nodes[0];
    return target ? { kind: "node", id: target.id } : null;
  }, [view]);
  const active = selection ?? defaultSelection;

  // Big graphs show amounts only for the selected account / transfer, so labels never pile up.
  const focusMode = view.edges.length > 8;

  const nodeById = useMemo(() => new Map(view.nodes.map((n) => [n.id, n])), [view.nodes]);
  const edgeById = useMemo(() => new Map(view.edges.map((e) => [e.id, e])), [view.edges]);
  const selectedNode = active?.kind === "node" ? nodeById.get(active.id) : undefined;
  const selectedEdge = active?.kind === "edge" ? edgeById.get(active.id) : undefined;
  const selectedEdgeId = selectedEdge?.id ?? null;
  const focusNodeIds = useMemo(() => {
    if (active?.kind === "node") return new Set([active.id]);
    if (active?.kind === "edge") {
      const e = edgeById.get(active.id);
      return new Set(e ? [e.from_account, e.to_account] : []);
    }
    return new Set<string>();
  }, [active, edgeById]);

  const nodes = useMemo<TrailNode[]>(
    () =>
      graph.nodes.map((n) => {
        const isSelected = active?.kind === "node" && active.id === n.id;
        return { ...n, selected: isSelected, data: { ...n.data, selected: isSelected } };
      }),
    [graph.nodes, active],
  );

  const edges = useMemo<TrailEdge[]>(
    () =>
      graph.edges.map((e) => {
        const isSelected = selectedEdgeId === e.id;
        const incident = focusNodeIds.has(e.source) || focusNodeIds.has(e.target);
        const showLabel = !focusMode || isSelected || incident;
        const dim = focusMode && !isSelected && !incident;
        const data: TrailEdgeData = { ...(e.data as TrailEdgeData), showLabel, dim, selected: isSelected };
        return { ...e, zIndex: isSelected ? 10 : e.zIndex, data } satisfies TrailEdge;
      }),
    [graph.edges, focusMode, selectedEdgeId, focusNodeIds],
  );

  const fit = () => {
    void rf.fitView({ padding: 0.04, minZoom: narrow ? 0.42 : 0.55, maxZoom: 1, duration: 260 });
  };

  if (view.nodes.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={<ScanSearch className="h-5 w-5" />}
          title="No traced transactions for this case"
          body="The money trail appears once transactions have been recorded and replayed. Nothing has been estimated."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SummaryLedger view={view} />

      {view.warnings.length > 0 ? (
        <div role="alert" className="rounded-lg border border-warn/35 bg-warn-soft px-4 py-3">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <AlertTriangle className="h-4 w-4 text-warn" aria-hidden />
            Notes from the replay
          </p>
          <ul className="mt-1.5 space-y-1">
            {view.warnings.map((w, i) => (
              <li key={i} className="text-[12.5px] leading-relaxed text-muted">
                {w}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Graph */}
      <section className="card overflow-hidden" aria-labelledby="trail-graph-heading">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id="trail-graph-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
              Money trail graph
            </h2>
            <p className="mt-0.5 max-w-[70ch] text-[12px] leading-snug text-muted">
              {narrow
                ? "Read left to right. Pick an account or a transfer above to inspect it. Drag the graph to pan."
                : `Read left to right. Select an account or a transfer: its amounts are highlighted here and the detail appears underneath.${
                    focusMode ? " Only the selected account's transfers show amounts." : ""
                  }`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={fit}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60"
            >
              <Maximize className="h-3.5 w-3.5" aria-hidden />
              Fit to screen
            </button>
          </div>
        </div>

        <div className="border-b border-line px-4 py-2.5 sm:px-5">
          <Legend />
        </div>

        {/* Small screens: pickers make every account and transfer inspectable even when the graph is zoomed out. */}
        <div className="grid gap-2 border-b border-line bg-raised/50 px-4 py-3 sm:hidden">
          <label className="block">
            <span className="label-caps text-[10px]">Inspect an account</span>
            <select
              value={selectedNode ? selectedNode.id : ""}
              onChange={(e) => {
                if (e.target.value) setSelection({ kind: "node", id: e.target.value });
              }}
              className="mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-[13px] text-ink"
            >
              {!selectedNode ? <option value="">Choose an account…</option> : null}
              {view.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} — {ENTITY_META[n.entity_type]?.label ?? n.entity_type}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label-caps text-[10px]">Inspect a transfer</span>
            <select
              value={selectedEdge ? selectedEdge.id : ""}
              onChange={(e) => {
                if (e.target.value) setSelection({ kind: "edge", id: e.target.value });
              }}
              className="mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-[13px] text-ink"
            >
              <option value="">Choose a transfer…</option>
              {[...view.edges]
                .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.from_name} → {e.to_name} · {formatINR(e.amount_paise)}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className="doc-stage relative h-[430px] w-full sm:h-[500px] xl:h-[520px]">
          <ReactFlow
            key={`${view.case_id}-${narrow ? "narrow" : "wide"}`}
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            fitViewOptions={{ padding: 0.04, minZoom: narrow ? 0.42 : 0.55, maxZoom: 1 }}
            minZoom={0.3}
            maxZoom={1.8}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
            zoomOnScroll={false}
            zoomOnPinch
            zoomOnDoubleClick={false}
            panOnScroll={false}
            preventScrolling={false}
            onNodeClick={(_, n) => setSelection({ kind: "node", id: n.id })}
            onEdgeClick={(_, e) => setSelection({ kind: "edge", id: e.id })}
            onPaneClick={() => setSelection(null)}
            proOptions={{ hideAttribution: true }}
            aria-label="Graph of traced account transfers"
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="rgb(var(--line-strong))" />
            <Controls showInteractive={false} position="bottom-left" />
          </ReactFlow>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[11.5px] text-muted sm:px-5">
          <span>
            {view.nodes.length} account{view.nodes.length === 1 ? "" : "s"} · {view.edges.length} transfer{view.edges.length === 1 ? "" : "s"} ·{" "}
            {view.layer_count} layer{view.layer_count === 1 ? "" : "s"}
          </span>
          <span className="hidden sm:inline">Drag to pan · use the buttons to zoom or fit</span>
        </div>
      </section>

      {/* Inspector */}
      <section className="card p-4 sm:p-5" aria-live="polite" aria-label="Selected trail item">
        {selectedEdge ? (
          <EdgeInspector edge={selectedEdge} />
        ) : selectedNode ? (
          <NodeInspector node={selectedNode} view={view} />
        ) : (
          <EmptyInspector message="Select an account or a transfer in the graph to see where its money came from." />
        )}
      </section>
    </div>
  );
}

export function MoneyTrail({ view }: { view: TracingView }) {
  return (
    <ReactFlowProvider>
      <TrailBoard view={view} />
    </ReactFlowProvider>
  );
}
