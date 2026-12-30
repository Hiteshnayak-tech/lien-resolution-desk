export type Role = "holder" | "analyst" | "approver" | "police";
export type OutcomeKey = "release" | "partial_release" | "continue_hold" | "escalate";
export type DeadlineKey = "response" | "decision" | "max_hold";
export type DeadlineStatus = "completed" | "overdue" | "due_soon" | "upcoming";

export interface User {
  id: string;
  name: string;
  initials: string;
  role: Role;
  title: string;
  organisation: string;
  email: string;
  account_id: string | null;
}

export interface Persona {
  id: string;
  name: string;
  initials: string;
  role: Role;
  title: string;
  organisation: string;
}

export interface Deadline {
  key: DeadlineKey;
  due_at: string;
  status: DeadlineStatus;
  completed: boolean;
  completed_at: string | null;
  days_remaining: number;
}

export interface AmountCheck {
  status: "match" | "mismatch" | "not_found";
  expected_paise?: number;
  found_paise?: number[];
  tolerance?: string;
}

export interface DateCheck {
  status: "match" | "mismatch" | "not_found";
  expected_date?: string;
  found_dates?: string[];
  tolerance?: string;
}

export interface DocFlag {
  code: string;
  message: string;
  snippet?: string;
}

export interface StatementCredit {
  date: string | null;
  description: string;
  reference: string;
  amount_paise: number;
}

export interface StatementSummary {
  rows: number;
  date_from: string | null;
  date_to: string | null;
  credits_total_paise: number;
  debits_total_paise: number;
  credits: StatementCredit[];
  debits: StatementCredit[];
}

export interface DocSummary {
  summary: string;
  extracted: {
    document_type?: string | null;
    amounts: { paise: number | null; raw: string; context?: string }[];
    dates: { raw: string; date?: string | null }[];
    reference_ids: string[];
    parties: string[];
    highlights?: { text: string; kind?: string }[];
    statement?: StatementSummary | null;
    extraction?: string;
    text_excerpt?: string;
  };
  checks: { amount: AmountCheck; date: DateCheck };
  missing: string[];
  flags: DocFlag[];
  model: string;
  injection_detected: boolean;
  created_at?: string;
}

export interface Doc {
  id: string;
  case_id: string;
  category: string;
  category_label: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  uploader_role: string;
  uploaded_by: string;
  created_at: string;
  status: string;
  sha256: string;
  summary: DocSummary | null;
}

export interface ProofItem {
  text: string;
  level: "required" | "suggested" | "document";
  code: string;
  document_id?: string;
  document_name?: string;
}

export interface Proof {
  status: "not_started" | "needs_more" | "ready_for_review";
  missing: ProofItem[];
  uploaded_categories: string[];
}

export interface Outcome {
  id: string;
  case_id: string;
  account_id: string | null;
  hold_id: string | null;
  outcome: OutcomeKey;
  amount_paise: number | null;
  reason: string;
  reason_hi: string | null;
  reason_mr: string | null;
  source: "bank_decision" | "police_direction";
  recommendation_id: string | null;
  decided_by: string;
  decided_by_name: string;
  decided_by_role: string;
  decided_at: string;
  holder_visible: number | boolean;
}

export interface Recommendation {
  id: string;
  case_id: string;
  account_id: string;
  hold_id: string;
  outcome: OutcomeKey;
  amount_paise: number | null;
  reason: string;
  reason_hi: string | null;
  reason_mr: string | null;
  recommended_by: string;
  recommended_by_name: string;
  recommended_at: string;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  decided_by: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_note: string | null;
}

export interface CaseEvent {
  id: string;
  case_id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  event_type: string;
  body: string;
  metadata: Record<string, unknown>;
  is_holder_visible: boolean;
  created_at: string;
}

export interface HoldInfo {
  id: string;
  amount_held_paise: number;
  usable_balance_paise: number;
  total_balance_paise: number;
  traced_amount_paise: number;
  amount_released_paise: number;
  status: string;
  reason_code: string;
  reason_params: { credit_date?: string; credit_amount_paise?: number; credit_count?: number };
  ordered_by: string;
  created_at: string;
  updated_at: string;
  traceable_balance_paise?: number;
}

export interface HolderCase {
  id: string;
  case_number: string;
  title: string;
  bank_name: string;
  police_unit: string;
  status: string;
  incident_at: string;
  hold_started_at: string;
  holder_responded_at: string | null;
}

export interface HolderView {
  as_of: string;
  customer_name: string;
  case: HolderCase;
  account: { id: string; name: string; bank_name: string; account_number_masked: string; ifsc: string };
  hold: HoldInfo;
  deadlines: Deadline[];
  next_deadline: Deadline | null;
  has_overdue: boolean;
  active_hold: boolean;
  documents: Doc[];
  proof: Proof;
  outcomes: Outcome[];
  events: CaseEvent[];
}

export interface RecBrief {
  id: string;
  outcome: OutcomeKey;
  amount_paise: number | null;
  recommended_by_name: string;
  recommended_at: string;
}

export type QueueState = "resolved" | "escalated" | "awaiting_approval" | "awaiting_holder" | "review_proof" | "decided";

export interface CaseListItem {
  id: string;
  case_number: string;
  title: string;
  bank_name: string;
  police_unit: string;
  incident_at: string;
  status: string;
  queue_state: QueueState;
  flags: string[];
  holder_name: string;
  account_number_masked: string;
  amount_held_paise: number;
  traced_amount_paise: number;
  amount_released_paise: number;
  amount_held_display: string;
  deadline: Deadline | null;
  deadlines: Deadline[];
  pending_recommendation: RecBrief | null;
  documents_count: number;
  proof_status: "none" | "partial" | "ready";
  updated_at: string;
  last_activity_at: string;
  priority: number;
}

export interface CaseCounts {
  all: number;
  needs_review: number;
  awaiting_approval: number;
  overdue: number;
  decided: number;
  closed: number;
}

export interface CaseListResponse {
  items: CaseListItem[];
  counts: CaseCounts;
  role: Role;
  as_of: string;
}

export interface StaffDetail {
  as_of: string;
  case: {
    id: string;
    case_number: string;
    title: string;
    description: string;
    crime_type: string;
    incident_at: string;
    bank_name: string;
    police_unit: string;
    status: string;
    traced_amount_paise: number;
    reported_amount_paise: number;
    hold_started_at: string;
    holder_responded_at: string | null;
    legal_hold_until: string | null;
    created_at: string;
    updated_at: string;
  };
  queue_state: QueueState;
  account: HolderView["account"] | null;
  hold: HoldInfo | null;
  active_hold: boolean;
  deadlines: Deadline[];
  next_deadline: Deadline | null;
  has_overdue: boolean;
  documents: Doc[];
  proof: Proof;
  recommendations: Recommendation[];
  pending_recommendation: Recommendation | null;
  outcomes: Outcome[];
  latest_outcome: Outcome | null;
  events: CaseEvent[];
  policy: Policy;
  bank_decision_at: string | null;
  permissions: { can_recommend: boolean; can_decide: boolean; can_direct: boolean; can_comment: boolean; can_view_tracing: boolean };
  role: Role;
}

export interface Policy {
  response_days: number;
  decision_after_response_days: number;
  decision_no_response_days: number;
  max_hold_days: number;
}

export interface SettingsResponse {
  policy: Policy;
  defaults: Policy;
  can_edit: boolean;
  updated_at: string;
}

export interface Reminder {
  id: string;
  case_id: string;
  kind: string;
  title: string;
  body: string;
  due_at: string | null;
  meta: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  read_at: string | null;
}

export interface NotificationsResponse {
  items: Reminder[];
  unread: number;
  as_of: string;
}

export interface TracePathStep {
  account_id: string;
  transaction_id: string;
  at: string;
  amount_paise: number;
}

export interface TracePacket {
  origin_transaction_id: string;
  origin_amount_paise: number;
  amount_paise: number;
  path: TracePathStep[];
}

export interface TracingNode {
  id: string;
  name: string;
  entity_type: "victim" | "beneficiary" | "intermediary" | "external" | "cash";
  bank_name: string;
  account_number_masked: string;
  is_hold_target: boolean;
  layer: number;
  sort_order: number;
  balance_paise: number;
  traceable_paise: number;
  clean_paise: number;
  held_paise: number;
  released_paise: number;
  packets: TracePacket[];
}

export interface TracingEdge {
  id: string;
  from_account: string;
  to_account: string;
  amount_paise: number;
  tainted_amount_paise: number;
  clean_amount_paise: number;
  occurred_at: string;
  channel: string;
  reference: string;
  description: string;
  from_name: string;
  to_name: string;
}

export interface TracingView {
  case_id: string;
  case_number: string;
  traced_amount_paise: number;
  total_tainted_remaining_paise: number;
  cash_withdrawn_total_paise: number;
  cash_withdrawn_tainted_paise: number;
  dissipated_tainted_paise: number;
  dissipated_total_paise: number;
  warnings: string[];
  nodes: TracingNode[];
  edges: TracingEdge[];
  layer_count: number;
}

export interface AuditEntry {
  id: number;
  case_id: string | null;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  prev_hash: string;
  entry_hash: string;
  created_at: string;
}

export interface AuditResponse {
  entries: AuditEntry[];
  chain_valid: boolean;
  scope: string;
  read_only: boolean;
}

export interface LoginResponse {
  token: string;
  user: User;
}
