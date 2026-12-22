import { useState } from 'react';

export function ImpactView() {
  const [failuresAvoided, setFailuresAvoided] = useState(5);
  const [repairCostLakh, setRepairCostLakh] = useState(1.0);
  const [avgLoadKw, setAvgLoadKw] = useState(30);
  const [outageHours, setOutageHours] = useState(48);
  const [visitsRedirected, setVisitsRedirected] = useState(5);
  const [hoursPerVisit, setHoursPerVisit] = useState(1.5);

  const moneySavedLakh = failuresAvoided * repairCostLakh;
  const energySavedMwh = (failuresAvoided * avgLoadKw * outageHours) / 1000;
  const crewHoursSavedWeek = visitsRedirected * hoursPerVisit;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">Potential Impact · Illustrative Calculator</div>
          <h1>Division Savings &amp; Reliability Estimator</h1>
          <p>
            Defaults match our Stage 1 submission examples. Replace with measured Stage 2 DISCOM
            values for final ROI, IRR, and payback period.
          </p>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card navy">
          <div className="kpi-label">Money (₹ per year)</div>
          <div className="kpi-value">₹ {moneySavedLakh.toFixed(1)} lakh</div>
          <div className="kpi-note">
            Example: {failuresAvoided} failures avoided at ₹{repairCostLakh.toFixed(1)}L each
          </div>
        </div>
        <div className="kpi-card highlight">
          <div className="kpi-label">Energy (MWh per year)</div>
          <div className="kpi-value">{energySavedMwh.toFixed(1)} MWh</div>
          <div className="kpi-note">
            {failuresAvoided} outages × {avgLoadKw} kW × {outageHours} hrs
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Time (hours per week)</div>
          <div className="kpi-value">{crewHoursSavedWeek.toFixed(1)} hrs</div>
          <div className="kpi-note">
            {visitsRedirected} visits redirected × {hoursPerVisit} h each
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Adjust Assumptions</div>
          <div className="field">
            <label>Failures avoided per year: {failuresAvoided}</label>
            <input
              type="range"
              min={1}
              max={40}
              value={failuresAvoided}
              onChange={(e) => setFailuresAvoided(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label>Repair cost per transformer (₹ lakh): ₹{repairCostLakh.toFixed(1)}L</label>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.1}
              value={repairCostLakh}
              onChange={(e) => setRepairCostLakh(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label>Average load per transformer (kW): {avgLoadKw} kW</label>
            <input
              type="range"
              min={10}
              max={150}
              step={5}
              value={avgLoadKw}
              onChange={(e) => setAvgLoadKw(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label>Outage duration avoided (hours): {outageHours} h</label>
            <input
              type="range"
              min={6}
              max={96}
              step={6}
              value={outageHours}
              onChange={(e) => setOutageHours(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label>Weekly visits shifted to riskier units: {visitsRedirected}</label>
            <input
              type="range"
              min={1}
              max={20}
              value={visitsRedirected}
              onChange={(e) => setVisitsRedirected(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label>Average crew time per visit (hours): {hoursPerVisit} h</label>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.5}
              value={hoursPerVisit}
              onChange={(e) => setHoursPerVisit(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-title">Why This Stays Free &amp; Viable</div>
          <div className="sec-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="sec-item">
              <div className="sec-item-head">Zero Paid Services or GPU</div>
              <div className="sec-item-desc">
                Pure CPU Gradient Boosted Trees runs in milliseconds on one laptop. No cloud lock-in,
                no API tokens, no license fees.
              </div>
            </div>
            <div className="sec-item">
              <div className="sec-item-head">A Saving, Not a Sale</div>
              <div className="sec-item-desc">
                DISCOMs pay from maintenance savings via fewer emergency replacements and shorter
                rural outages.
              </div>
            </div>
            <div className="sec-item">
              <div className="sec-item-head">Pilot to State Rollout</div>
              <div className="sec-item-desc">
                Start with one division using masked utility records; expand cleanly to any division
                sharing the same CSV schema.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
