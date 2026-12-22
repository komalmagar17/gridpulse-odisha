export interface User {
  username: string;
  displayName: string;
  role: 'engineer' | 'reviewer';
  division: string;
}

export interface FeatureImportance {
  feature: string;
  importance: number;
}

export interface MetaResponse {
  source: string;
  numTransformers: number;
  numWeeks: number;
  totalRecords: number;
  totalFailures: number;
  piiPresent: boolean;
  weeks: number[];
  currentWeek: number;
  splitWeek: number;
  divisions: string[];
  topN: number;
  explorationRatio: number;
  loggedInspections: number;
  model: {
    type: string;
    nEstimators: number;
    maxDepth: number;
    learningRate: number;
    featureImportances: FeatureImportance[];
  };
}

export interface PlanItem {
  rank: number;
  transformer_id: string;
  division: string;
  feeder_type: string;
  kva_rating: number;
  age_years: number;
  consumers_served: number;
  travel_time_hrs: number;
  load_pct: number;
  avg_load_4w: number;
  peak_load_pct: number;
  load_trend_4w: number;
  oil_temp_c: number;
  days_since_inspection: number;
  inspection_count: number;
  prior_failures: number;
  risk_score: number;
  impact_factor: number;
  priority_score: number;
  uncertainty_score: number;
  actual_failure: number;
  slot_type: 'Risk Priority' | 'Exploration';
  reason: string;
  status: 'Pending' | 'Approved' | 'Skipped' | 'Inspected';
  engineer_note: string;
  updated_by: string | null;
  updated_at: string | null;
}

export interface PlannerResponse {
  week: number;
  season: string;
  division: string;
  topN: number;
  explorationRatio: number;
  summary: {
    totalTransformersInScope: number;
    visitsPlanned: number;
    exploitSlots: number;
    exploreSlots: number;
    consumersProtected: number;
    totalTravelHrs: number;
    approvedCount: number;
    pendingCount: number;
    highRiskCount: number;
  };
  plan: PlanItem[];
}

export interface BacktestReplayPoint {
  week: number;
  season: string;
  total_failures: number;
  gbm_caught: number;
  baseline_caught: number;
  gbm_cumulative: number;
  baseline_cumulative: number;
  exploration_hits: number;
  visits: number;
}

export interface BacktestResponse {
  splitWeek: number;
  trainWeeksCount: number;
  testWeeksCount: number;
  topN: number;
  explorationRatio: number;
  totalTestFailures: number;
  gbmFailuresCaught: number;
  baselineFailuresCaught: number;
  gbmHitRatePct: number;
  baselineHitRatePct: number;
  liftFactor: number;
  gbmConsumersProtected: number;
  baselineConsumersProtected: number;
  featureImportances: FeatureImportance[];
  replay: BacktestReplayPoint[];
}

export interface TransformerRow {
  transformer_id: string;
  division: string;
  feeder_type: string;
  kva_rating: number;
  age_years: number;
  consumers_served: number;
  travel_time_hrs: number;
  prior_failures: number;
  inspection_count: number;
  latest_load_pct: number | null;
  avg_load_4w: number | null;
  oil_temp_c: number | null;
  days_since_inspection: number | null;
}

export interface TransformerHistoryPoint {
  week: number;
  season: string;
  load_pct: number;
  peak_load_pct: number;
  oil_temp_c: number;
  failure: number;
}

export interface OfficialSummaryResponse {
  source: string;
  joinReport: {
    masterCount: number;
    loadingRowsTotal: number;
    loadingJoinedToMaster: number;
    masterMissingLoading: number;
    unmatchedLoadingRows: number;
    maintenanceRows: number;
    maintenanceLinkedToMaster: number;
    maintenanceLinkStatus: string;
    candidateCount: number;
  };
  maintenanceSummary: {
    typeCounts: { breakdown: number; corrective: number; preventive: number; other: number };
    topWorkNoteSignals: Array<{ label: string; count: number }>;
  };
  totalMasterScored: number;
  topCandidates: Array<{
    rank: number;
    transformer_name: string;
    feeder: string;
    rating: number;
    may_2026_peak_loading: number | null;
    loading_status: string;
    risk_score: number;
    reason: string;
  }>;
  rubricChecklist: Array<{ criterion: string; status: string; note: string }>;
}

export interface SecurityStatusResponse {
  controls: Array<{ name: string; detail: string; active: boolean }>;
  auditIntegrity: {
    valid: boolean;
    checked: number;
    brokenAtSeq: number | null;
    total: number;
  };
  recentEvents: Array<{
    seq: number;
    timestamp: string;
    actor: string;
    role: string;
    action: string;
    target: string;
    ip: string;
    hash: string;
  }>;
}
