/**
 * Weekly Maintenance Planner, Explainability Engine & Temporal Backtester.
 * - Trains Gradient Boosted Trees on earlier months (weeks <= splitWeek)
 * - Evaluates on unseen later months (weeks > splitWeek)
 * - Compares against "Oldest-First" baseline on real failures caught in top-N visits
 * - Reserves ~1 in 5 (20%) slots for little-known/high-uncertainty units (exploration)
 */

const { GradientBoostedClassifier, clamp } = require("./gbm");

const FEATURE_NAMES = [
  "avg_load_4w",
  "load_trend_4w",
  "peak_load_pct",
  "oil_temp_c",
  "overheat_events",
  "days_since_inspection",
  "prior_failures",
  "age_years",
  "inspection_count",
  "is_monsoon",
];

function recordToFeatures(r) {
  return [
    Number(r.avg_load_4w ?? r.load_pct ?? 50),
    Number(r.load_trend_4w ?? 0),
    Number(r.peak_load_pct ?? r.load_pct ?? 60),
    Number(r.oil_temp_c ?? 55),
    Number(r.overheat_events ?? 0),
    Number(r.days_since_inspection ?? 90),
    Number(r.prior_failures ?? 0),
    Number(r.age_years ?? 10),
    Number(r.inspection_count ?? 0),
    r.season === "Monsoon" ? 1 : 0,
  ];
}

function buildHumanReason(record, isExploration, contributions = []) {
  const reasons = [];

  if (record.avg_load_4w >= 85) {
    reasons.push(`Heavily loaded for weeks (avg ${Math.round(record.avg_load_4w)}%)`);
  } else if (record.load_trend_4w >= 8) {
    reasons.push(`Rising load trend (+${Math.round(record.load_trend_4w)}% in 4w)`);
  }

  if (record.peak_load_pct >= 100) {
    reasons.push(`Peak overload (${Math.round(record.peak_load_pct)}%)`);
  }

  if (record.prior_failures >= 1) {
    reasons.push(
      record.prior_failures === 1
        ? "1 prior failure recorded"
        : `${record.prior_failures} prior failures recorded`
    );
  }

  if (record.oil_temp_c >= 78) {
    reasons.push(`High oil temp (${Math.round(record.oil_temp_c)}°C)`);
  }

  if (record.days_since_inspection >= 180) {
    reasons.push(`Long overdue (${Math.round(record.days_since_inspection)}d since check)`);
  } else if (record.inspection_count === 0) {
    reasons.push("Never inspected in record window");
  }

  if (record.age_years >= 18 && reasons.length < 2) {
    reasons.push(`Aging unit (${record.age_years} yrs)`);
  }

  if (isExploration) {
    if (record.inspection_count === 0) {
      return "Little-known unit — exploration slot to fix blind spot";
    }
    return `Low inspection history (${record.inspection_count} checks) — exploration slot`;
  }

  if (reasons.length === 0) {
    // Fall back to top positive feature contribution
    let topIdx = 0;
    let topVal = -Infinity;
    for (let i = 0; i < contributions.length; i++) {
      if (contributions[i] > topVal) {
        topVal = contributions[i];
        topIdx = i;
      }
    }
    const labelMap = {
      avg_load_4w: "Sustained load above division average",
      load_trend_4w: "Gradual upward load drift",
      peak_load_pct: "Elevated peak demand spikes",
      oil_temp_c: "Thermal stress reading",
      overheat_events: "Repeated overload events",
      days_since_inspection: "Inspection interval overdue",
      prior_failures: "Previous fault history",
      age_years: "Older asset profile",
      inspection_count: "Sparse inspection record",
      is_monsoon: "Monsoon feeder stress",
    };
    return labelMap[FEATURE_NAMES[topIdx]] || "Combined multi-factor risk";
  }

  return reasons.slice(0, 2).join(" · ");
}

/**
 * Uncertainty score: rewards units with few inspections and long time since last visit.
 */
function uncertaintyScore(record) {
  const obsPenalty = 1 / (1 + Number(record.inspection_count ?? 0) * 1.15);
  const staleness = clamp(Number(record.days_since_inspection ?? 0) / 365, 0, 1);
  return Number((obsPenalty * 0.65 + staleness * 0.35).toFixed(4));
}

function trainModelOnRecords(records) {
  const X = records.map(recordToFeatures);
  const y = records.map((r) => (r.failure ? 1 : 0));
  const model = new GradientBoostedClassifier({
    nEstimators: 38,
    learningRate: 0.14,
    maxDepth: 2,
    minSamplesLeaf: 10,
    regLambda: 5.0,
    featureNames: FEATURE_NAMES,
  });
  model.fit(X, y, FEATURE_NAMES);
  return model;
}

/**
 * Build a weekly visit plan of size `topN` with ~`explorationRatio` (default 0.2 = 1 in 5)
 * reserved for little-known/high-uncertainty units.
 */
function buildWeeklyPlan({ model, weekRecords, topN = 15, explorationRatio = 0.2, approvals = {}, feedbackOverrides = {} }) {
  const maxConsumers = Math.max(
    ...weekRecords.map((r) => Number(r.consumers_served ?? 1)),
    1
  );

  const scored = weekRecords.map((raw) => {
    const r = { ...raw };
    const fb = feedbackOverrides[r.transformer_id];
    if (fb) {
      r.inspection_count = (r.inspection_count ?? 0) + fb.count;
      r.days_since_inspection = fb.daysSince ?? r.days_since_inspection;
    }

    const feats = recordToFeatures(r);
    const riskProb = model.predictProba(feats);
    const contrib = model.explain(feats);
    const impactFactor = 0.45 + 0.55 * (Number(r.consumers_served ?? 50) / maxConsumers);
    const priorityScore = riskProb * impactFactor;
    const uncertainty = uncertaintyScore(r);

    // Apply engineer feedback adjustment (if recently inspected healthy, temper risk; if fault found, boost)
    let adjustedPriority = priorityScore;
    if (fb?.lastOutcome === "healthy") adjustedPriority *= 0.45;
    if (fb?.lastOutcome === "defect_found") adjustedPriority *= 1.35;

    return {
      transformer_id: r.transformer_id,
      division: r.division,
      feeder_type: r.feeder_type,
      kva_rating: r.kva_rating,
      age_years: r.age_years,
      consumers_served: r.consumers_served,
      travel_time_hrs: r.travel_time_hrs,
      load_pct: r.load_pct,
      avg_load_4w: r.avg_load_4w,
      peak_load_pct: r.peak_load_pct,
      load_trend_4w: r.load_trend_4w,
      oil_temp_c: r.oil_temp_c,
      days_since_inspection: r.days_since_inspection,
      inspection_count: r.inspection_count,
      prior_failures: r.prior_failures,
      risk_score: Number((riskProb * 100).toFixed(1)),
      impact_factor: Number(impactFactor.toFixed(2)),
      priority_score: Number((adjustedPriority * 100).toFixed(1)),
      uncertainty_score: Number((uncertainty * 100).toFixed(1)),
      actual_failure: r.failure ? 1 : 0,
      contrib,
      rawRecord: r,
    };
  });

  const exploreCount = Math.max(1, Math.round(topN * explorationRatio));
  const exploitCount = Math.max(1, topN - exploreCount);

  const byPriority = [...scored].sort((a, b) => b.priority_score - a.priority_score);
  const pickedIds = new Set();
  const plan = [];

  // 1. Risk × people affected slots
  for (const item of byPriority) {
    if (plan.length >= exploitCount) break;
    pickedIds.add(item.transformer_id);
    const approval = approvals[item.transformer_id] || null;
    plan.push({
      ...omitInternal(item),
      rank: plan.length + 1,
      slot_type: "Risk Priority",
      reason: buildHumanReason(item.rawRecord, false, item.contrib),
      status: approval?.status || "Pending",
      engineer_note: approval?.note || "",
      updated_by: approval?.updatedBy || null,
      updated_at: approval?.updatedAt || null,
    });
  }

  // 2. Exploration slots (~1 in 5) for little-known / uncertain units
  const byUncertainty = [...scored]
    .filter((s) => !pickedIds.has(s.transformer_id))
    .sort((a, b) => b.uncertainty_score * 0.7 + b.risk_score * 0.003 - (a.uncertainty_score * 0.7 + a.risk_score * 0.003));

  for (const item of byUncertainty) {
    if (plan.length >= topN) break;
    pickedIds.add(item.transformer_id);
    const approval = approvals[item.transformer_id] || null;
    plan.push({
      ...omitInternal(item),
      rank: plan.length + 1,
      slot_type: "Exploration",
      reason: buildHumanReason(item.rawRecord, true, item.contrib),
      status: approval?.status || "Pending",
      engineer_note: approval?.note || "",
      updated_by: approval?.updatedBy || null,
      updated_at: approval?.updatedAt || null,
    });
  }

  return {
    plan,
    allScoredCount: scored.length,
    exploitSlots: exploitCount,
    exploreSlots: plan.filter((p) => p.slot_type === "Exploration").length,
  };
}

function omitInternal(item) {
  const { contrib, rawRecord, ...rest } = item;
  return rest;
}

/**
 * Temporal backtest: train strictly on weeks <= splitWeek,
 * evaluate week-by-week on unseen weeks > splitWeek.
 * Compares:
 *   1. Our GBM + Impact + 20% Exploration (online feedback replay)
 *   2. Oldest-First Baseline (same top-N visits per week)
 */
function runBacktest({ weeklyRecords, splitWeek = 16, topN = 15, explorationRatio = 0.2 }) {
  const allWeeks = [...new Set(weeklyRecords.map((r) => r.week))].sort((a, b) => a - b);
  const trainWeeks = allWeeks.filter((w) => w <= splitWeek);
  const testWeeks = allWeeks.filter((w) => w > splitWeek);

  const trainRecords = weeklyRecords.filter((r) => r.week <= splitWeek);
  const model = trainModelOnRecords(trainRecords);

  const replay = [];
  let gbmCumCaught = 0;
  let baselineCumCaught = 0;
  let totalFailures = 0;
  let gbmConsumersProtected = 0;
  let baselineConsumersProtected = 0;
  const feedbackState = {};

  for (const w of testWeeks) {
    const wRecords = weeklyRecords.filter((r) => r.week === w);
    const weekFailures = wRecords.filter((r) => r.failure === 1);
    const weekFailureCount = weekFailures.length;
    totalFailures += weekFailureCount;

    const { plan } = buildWeeklyPlan({
      model,
      weekRecords: wRecords,
      topN,
      explorationRatio,
      feedbackOverrides: feedbackState,
    });

    const gbmHits = plan.filter((p) => p.actual_failure === 1);
    const gbmCaught = gbmHits.length;
    gbmCumCaught += gbmCaught;
    gbmConsumersProtected += gbmHits.reduce((s, p) => s + p.consumers_served, 0);

    // Feed inspection results back into state for subsequent weeks
    for (const p of plan) {
      const prev = feedbackState[p.transformer_id] || { count: 0 };
      feedbackState[p.transformer_id] = {
        count: prev.count + 1,
        daysSince: 7,
        lastOutcome: p.actual_failure === 1 ? "defect_found" : "healthy",
      };
    }

    // Oldest-first baseline: same top-N visits
    const oldest = [...wRecords]
      .sort((a, b) => b.age_years - a.age_years || b.days_since_inspection - a.days_since_inspection)
      .slice(0, topN);
    const baseHits = oldest.filter((r) => r.failure === 1);
    const baseCaught = baseHits.length;
    baselineCumCaught += baseCaught;
    baselineConsumersProtected += baseHits.reduce((s, r) => s + r.consumers_served, 0);

    replay.push({
      week: w,
      season: wRecords[0]?.season ?? "Unknown",
      total_failures: weekFailureCount,
      gbm_caught: gbmCaught,
      baseline_caught: baseCaught,
      gbm_cumulative: gbmCumCaught,
      baseline_cumulative: baselineCumCaught,
      exploration_hits: plan.filter((p) => p.slot_type === "Exploration" && p.actual_failure === 1).length,
      visits: topN,
    });
  }

  const lift = baselineCumCaught > 0 ? Number((gbmCumCaught / baselineCumCaught).toFixed(2)) : gbmCumCaught > 0 ? 2.0 : 1.0;

  return {
    splitWeek,
    trainWeeksCount: trainWeeks.length,
    testWeeksCount: testWeeks.length,
    topN,
    explorationRatio,
    totalTestFailures: totalFailures,
    gbmFailuresCaught: gbmCumCaught,
    baselineFailuresCaught: baselineCumCaught,
    gbmHitRatePct: totalFailures > 0 ? Number(((gbmCumCaught / totalFailures) * 100).toFixed(1)) : 0,
    baselineHitRatePct: totalFailures > 0 ? Number(((baselineCumCaught / totalFailures) * 100).toFixed(1)) : 0,
    liftFactor: lift,
    gbmConsumersProtected,
    baselineConsumersProtected,
    featureImportances: model.getFeatureImportances(),
    replay,
  };
}

module.exports = {
  FEATURE_NAMES,
  trainModelOnRecords,
  buildWeeklyPlan,
  runBacktest,
  uncertaintyScore,
};
