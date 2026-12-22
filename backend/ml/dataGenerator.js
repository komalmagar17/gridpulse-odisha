/**
 * Deterministic synthetic Odisha distribution transformer dataset generator.
 * Produces masked, PII-free utility records mirroring Stage 1 specifications:
 * - Essential: transformer_id, age_years, load_pct, inspection_count, days_since_inspection, failure
 * - Nice to have: season, feeder_type, consumers_served, division, kva_rating
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIVISIONS = [
  "Cuttack Rural",
  "Sambalpur",
  "Bhubaneswar North",
  "Balasore",
  "Berhampur",
  "Rourkela",
];

const FEEDER_TYPES = ["Rural", "Semi-Urban", "Urban", "Agricultural"];
const KVA_RATINGS = [25, 63, 100, 160, 250];

function seasonForWeek(week) {
  // 26-week span across summer -> monsoon -> post-monsoon
  if (week <= 8) return "Summer";
  if (week <= 18) return "Monsoon";
  return "Post-Monsoon";
}

function seasonFactor(season, feederType) {
  if (season === "Summer") {
    return feederType === "Urban" ? 1.18 : feederType === "Semi-Urban" ? 1.12 : 1.07;
  }
  if (season === "Monsoon") {
    return feederType === "Agricultural" ? 1.14 : 1.04;
  }
  return 0.96;
}

function generateOdishaDataset({ numTransformers = 160, numWeeks = 26, seed = 202704 } = {}) {
  const rng = mulberry32(seed);
  const transformers = [];
  const weeklyRecords = [];

  for (let i = 0; i < numTransformers; i++) {
    const id = `TX-${String(i + 1001).padStart(4, "0")}`;
    const division = DIVISIONS[Math.floor(rng() * DIVISIONS.length)];
    const feederType = FEEDER_TYPES[Math.floor(rng() * FEEDER_TYPES.length)];
    const kvaRating = KVA_RATINGS[Math.floor(rng() * KVA_RATINGS.length)];
    const ageYears = Math.round((1.5 + rng() * 23.5) * 10) / 10;

    // Rural feeders in Odisha tend to have fewer inspections and higher travel cost
    const isUnderObserved = rng() < 0.24;
    const baseLoad = 42 + rng() * 44; // 42% - 86%
    const loadVolatility = 4 + rng() * 14;
    const consumersServed =
      feederType === "Urban"
        ? Math.round(140 + rng() * 340)
        : feederType === "Semi-Urban"
          ? Math.round(80 + rng() * 190)
          : feederType === "Agricultural"
            ? Math.round(25 + rng() * 85)
            : Math.round(45 + rng() * 130);

    const priorFailures = rng() < 0.14 ? (rng() < 0.25 ? 2 : 1) : 0;
    const travelTimeHrs =
      feederType === "Urban"
        ? Math.round((0.4 + rng() * 0.6) * 10) / 10
        : feederType === "Semi-Urban"
          ? Math.round((0.8 + rng() * 0.8) * 10) / 10
          : Math.round((1.3 + rng() * 1.9) * 10) / 10;

    // Latent stress factor (hidden from model) that drives true failure propensity
    const latentDefect = rng() < 0.18 ? 0.85 + rng() * 0.8 : 0;
    const initialInspections = isUnderObserved ? 0 : Math.floor(1 + rng() * 4);
    let daysSinceInspection = isUnderObserved
      ? Math.round(190 + rng() * 190)
      : Math.round(25 + rng() * 160);
    let inspectionCount = initialInspections;
    let cumulativeFailures = priorFailures;
    let recentLoads = [];
    let overheatEvents = 0;

    // Missing/masked optional fields to mirror real utility data
    const feederMasked = rng() < 0.05 ? null : feederType;

    const unit = {
      transformer_id: id,
      division,
      feeder_type: feederMasked ?? "Unknown",
      kva_rating: kvaRating,
      age_years: ageYears,
      consumers_served: consumersServed,
      travel_time_hrs: travelTimeHrs,
      prior_failures: priorFailures,
      baseline_inspections: initialInspections,
      is_under_observed: isUnderObserved,
    };

    transformers.push(unit);

    for (let w = 1; w <= numWeeks; w++) {
      const season = seasonForWeek(w);
      const sf = seasonFactor(season, feederType);
      const drift = latentDefect > 0 ? w * 0.55 : (rng() - 0.5) * 2.2;
      const noise = (rng() - 0.5) * loadVolatility;
      const loadPct = Math.max(18, Math.min(122, Math.round((baseLoad * sf + drift + noise) * 10) / 10));
      const peakLoadPct = Math.max(loadPct, Math.min(138, Math.round((loadPct + 5 + rng() * 16) * 10) / 10));

      recentLoads.push(loadPct);
      if (recentLoads.length > 4) recentLoads.shift();

      const avgLoad4w = Math.round((recentLoads.reduce((a, b) => a + b, 0) / recentLoads.length) * 10) / 10;
      const loadTrend4w = recentLoads.length >= 2
        ? Math.round((recentLoads[recentLoads.length - 1] - recentLoads[0]) * 10) / 10
        : 0;

      if (peakLoadPct > 96) overheatEvents += 1;

      // Ambient oil temp proxy (higher in summer & heavy load)
      const oilTempC = Math.round((34 + (season === "Summer" ? 13 : season === "Monsoon" ? 6 : 4) + (loadPct / 100) * 38 + (rng() - 0.5) * 5) * 10) / 10;

      // True failure probability — rare event (~2-4% weekly across risky units, ~0.8% overall)
      // Heavily driven by sustained high load, rising load trend, oil temp, monsoon surge, prior failures, overdue inspection
      let z = -6.15;
      z += Math.max(0, avgLoad4w - 72) * 0.095;
      z += Math.max(0, loadTrend4w - 2) * 0.08;
      z += Math.max(0, peakLoadPct - 95) * 0.075;
      z += Math.max(0, oilTempC - 74) * 0.06;
      z += cumulativeFailures * 0.95;
      z += Math.max(0, daysSinceInspection - 110) * 0.008;
      z += Math.max(0, ageYears - 12) * 0.065;
      z += season === "Monsoon" && feederType === "Rural" ? 0.45 : 0;
      z += latentDefect * 1.15;
      z += inspectionCount === 0 ? 0.55 : 0;

      const prob = 1 / (1 + Math.exp(-z));
      const failed = rng() < prob ? 1 : 0;

      weeklyRecords.push({
        week: w,
        season,
        transformer_id: id,
        division,
        feeder_type: unit.feeder_type,
        kva_rating: kvaRating,
        age_years: ageYears,
        consumers_served: consumersServed,
        travel_time_hrs: travelTimeHrs,
        load_pct: loadPct,
        peak_load_pct: peakLoadPct,
        avg_load_4w: avgLoad4w,
        load_trend_4w: loadTrend4w,
        oil_temp_c: oilTempC,
        overheat_events: overheatEvents,
        days_since_inspection: daysSinceInspection,
        inspection_count: inspectionCount,
        prior_failures: cumulativeFailures,
        failure: failed,
      });

      daysSinceInspection += 7;
      if (failed === 1) {
        cumulativeFailures += 1;
        daysSinceInspection = 7;
        inspectionCount += 1;
      }
    }
  }

  return {
    transformers,
    weeklyRecords,
    meta: {
      source: "Masked Odisha Demo Dataset (Synthetic)",
      numTransformers,
      numWeeks,
      totalRecords: weeklyRecords.length,
      totalFailures: weeklyRecords.reduce((s, r) => s + r.failure, 0),
      piiPresent: false,
      generatedAt: new Date().toISOString(),
    },
  };
}

module.exports = {
  generateOdishaDataset,
  DIVISIONS,
  FEEDER_TYPES,
  seasonForWeek,
};
