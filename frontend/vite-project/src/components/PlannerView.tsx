import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import type { MetaResponse, PlanItem, PlannerResponse, User } from '../types';

interface Props {
  meta: MetaResponse;
  user: User;
  onModelUpdated: () => void;
}

export function PlannerView({ meta, user, onModelUpdated }: Props) {
  const [week, setWeek] = useState(meta.currentWeek);
  const [topN, setTopN] = useState(meta.topN);
  const [division, setDivision] = useState('All');
  const [explorationPct, setExplorationPct] = useState(Math.round(meta.explorationRatio * 100));
  const [data, setData] = useState<PlannerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [slotFilter, setSlotFilter] = useState<'all' | 'Risk Priority' | 'Exploration'>('all');
  const [inspectItem, setInspectItem] = useState<PlanItem | null>(null);
  const [outcome, setOutcome] = useState<'healthy' | 'minor_wear' | 'defect_found'>('healthy');
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isEngineer = user.role === 'engineer';

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.planner({
        week,
        topN,
        division,
        explorationRatio: explorationPct / 100,
      });
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load weekly plan');
    } finally {
      setLoading(false);
    }
  }, [week, topN, division, explorationPct]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  async function handleStatus(item: PlanItem, status: 'Approved' | 'Skipped' | 'Pending') {
    if (!isEngineer) return;
    setBusyId(item.transformer_id);
    setError('');
    setNotice('');
    try {
      await api.updateStatus(week, item.transformer_id, status, item.engineer_note);
      setNotice(`${item.transformer_id} marked as ${status}.`);
      await loadPlan();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update status');
    } finally {
      setBusyId(null);
    }
  }

  async function handleApproveWeek() {
    if (!isEngineer || !data) return;
    setBusyId('__bulk__');
    setError('');
    setNotice('');
    try {
      const ids = data.plan.map((p) => p.transformer_id);
      const res = await api.approveWeek(week, ids);
      setNotice(`Approved ${res.approvedCount} pending visit(s) for Week ${week}.`);
      await loadPlan();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bulk approve failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleFlag(item: PlanItem) {
    const reason = window.prompt(
      `Flag prediction for ${item.transformer_id} (logged in SHA-256 audit trail). Why does this look wrong?`
    );
    if (!reason || reason.trim().length < 3) return;
    setBusyId(item.transformer_id);
    setError('');
    setNotice('');
    try {
      const res = await api.flagPrediction(week, item.transformer_id, reason.trim());
      setNotice(`Flagged ${item.transformer_id} for review (audit entry #${res.auditSeq}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not flag prediction');
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectItem || !isEngineer) return;
    setBusyId(inspectItem.transformer_id);
    setError('');
    setNotice('');
    try {
      await api.logInspection({
        week,
        transformer_id: inspectItem.transformer_id,
        outcome,
        note,
      });
      setNotice(
        `Inspection logged for ${inspectItem.transformer_id} (${outcome.replace('_', ' ')}). Model retrained on updated feedback.`
      );
      setInspectItem(null);
      setNote('');
      setOutcome('healthy');
      onModelUpdated();
      await loadPlan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log inspection');
    } finally {
      setBusyId(null);
    }
  }

  const visiblePlan = data
    ? data.plan.filter((p) => (slotFilter === 'all' ? true : p.slot_type === slotFilter))
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">Weekly Maintenance Planner</div>
          <h1>Inspection Priority List — Week {week}</h1>
          <p>
            Ranked by <strong>Risk × Consumers Affected</strong>, with ~1 in 5 slots reserved for
            little-known units so the model fixes its blind spots.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a
            className="btn btn-outline"
            href={`/api/planner/${week}/export?topN=${topN}`}
            download
          >
            Export Safe CSV
          </a>
          {isEngineer && (
            <button
              className="btn btn-accent"
              onClick={handleApproveWeek}
              disabled={busyId === '__bulk__' || !data || data.summary.pendingCount === 0}
            >
              {busyId === '__bulk__' ? 'Approving...' : 'Approve Entire Week'}
            </button>
          )}
        </div>
      </div>

      {!isEngineer && (
        <div className="alert alert-info">
          Signed in as <strong>Reviewer (Read-Only)</strong>. Sign in as <code>engineer</code> to
          approve visits, log inspections, or upload datasets.
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="controls-bar">
        <div className="control-group">
          <label htmlFor="week-select">Week:</label>
          <select id="week-select" value={week} onChange={(e) => setWeek(Number(e.target.value))}>
            {meta.weeks.map((w) => (
              <option key={w} value={w}>
                Week {w}
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="div-select">Division:</label>
          <select
            id="div-select"
            value={division}
            onChange={(e) => setDivision(e.target.value)}
          >
            <option value="All">All Divisions</option>
            {meta.divisions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="topn-select">Visits (Top-N):</label>
          <select id="topn-select" value={topN} onChange={(e) => setTopN(Number(e.target.value))}>
            {[10, 15, 20, 25].map((n) => (
              <option key={n} value={n}>
                {n} visits
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="explore-select">Explore %:</label>
          <select
            id="explore-select"
            value={explorationPct}
            onChange={(e) => setExplorationPct(Number(e.target.value))}
          >
            <option value={10}>10% (1 in 10)</option>
            <option value={20}>20% (1 in 5 · Target)</option>
            <option value={30}>30% (3 in 10)</option>
          </select>
        </div>

        <div className="control-group" style={{ marginLeft: 'auto' }}>
          <label htmlFor="slot-filter">Show:</label>
          <select
            id="slot-filter"
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value as typeof slotFilter)}
          >
            <option value="all">All Slots</option>
            <option value="Risk Priority">Risk Priority Only</option>
            <option value="Exploration">Exploration Only</option>
          </select>
        </div>
      </div>

      {data && (
        <div className="kpi-grid">
          <div className="kpi-card navy">
            <div className="kpi-label">Visits Planned</div>
            <div className="kpi-value">{data.summary.visitsPlanned}</div>
            <div className="kpi-note">
              {data.season} · {data.summary.totalTransformersInScope} units scored
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Risk Priority Slots</div>
            <div className="kpi-value">{data.summary.exploitSlots}</div>
            <div className="kpi-note">Top Risk × Impact scores</div>
          </div>
          <div className="kpi-card highlight">
            <div className="kpi-label">Exploration Slots</div>
            <div className="kpi-value">{data.summary.exploreSlots}</div>
            <div className="kpi-note">~1 in 5 for little-known units</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Consumers Protected</div>
            <div className="kpi-value">{data.summary.consumersProtected.toLocaleString()}</div>
            <div className="kpi-note">Est. {data.summary.totalTravelHrs} crew travel hrs</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Approved / Done</div>
            <div className="kpi-value">
              {data.summary.approvedCount}/{data.summary.visitsPlanned}
            </div>
            <div className="kpi-note">{data.summary.pendingCount} awaiting engineer review</div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-title">
          <span>Prioritized Weekly Visit Queue</span>
          <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-muted)' }}>
            Human-in-the-loop: tool only suggests, engineer approves every visit
          </span>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Scoring transformers with Gradient Boosted Trees...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Transformer</th>
                  <th>Division / Feeder</th>
                  <th>Slot Type</th>
                  <th>Risk Score</th>
                  <th>Consumers</th>
                  <th>Priority</th>
                  <th>Why Visit First (Plain English)</th>
                  <th>Status</th>
                  {isEngineer && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {visiblePlan.map((item) => {
                  const barColor =
                    item.risk_score >= 30
                      ? '#b91c1c'
                      : item.risk_score >= 12
                        ? '#c95c2a'
                        : '#157f97';
                  return (
                    <tr key={item.transformer_id}>
                      <td>{item.rank}</td>
                      <td>
                        <div className="tx-id">{item.transformer_id}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {item.kva_rating} kVA · {item.age_years}y old
                        </div>
                      </td>
                      <td>
                        <div>{item.division}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {item.feeder_type} · {item.travel_time_hrs}h travel
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            item.slot_type === 'Exploration' ? 'badge-explore' : 'badge-risk'
                          }`}
                        >
                          {item.slot_type === 'Exploration' ? 'Explore · Blind Spot' : 'Risk Priority'}
                        </span>
                      </td>
                      <td>
                        <div className="risk-bar-wrap">
                          <div className="risk-bar">
                            <div
                              className="risk-bar-fill"
                              style={{
                                width: `${Math.min(100, Math.max(4, item.risk_score * 1.4))}%`,
                                background: barColor,
                              }}
                            />
                          </div>
                          <strong>{item.risk_score}%</strong>
                        </div>
                      </td>
                      <td>{item.consumers_served}</td>
                      <td>
                        <strong>{item.priority_score}</strong>
                      </td>
                      <td style={{ maxWidth: 260 }}>
                        <div>{item.reason}</div>
                        {item.engineer_note && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--teal)', marginTop: 2 }}>
                            Note: {item.engineer_note}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge badge-${item.status.toLowerCase()}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      {isEngineer && (
                        <td>
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap' }}>
                            {item.status !== 'Approved' && item.status !== 'Inspected' && (
                              <button
                                className="btn btn-sm btn-approve"
                                disabled={busyId === item.transformer_id}
                                onClick={() => handleStatus(item, 'Approved')}
                              >
                                Approve
                              </button>
                            )}
                            <button
                              className="btn btn-sm btn-outline"
                              disabled={busyId === item.transformer_id}
                              onClick={() => {
                                setInspectItem(item);
                                setNote('');
                                setOutcome('healthy');
                              }}
                            >
                              Log Visit
                            </button>
                            {item.status === 'Pending' && (
                              <button
                                className="btn btn-sm btn-outline"
                                disabled={busyId === item.transformer_id}
                                onClick={() => handleStatus(item, 'Skipped')}
                              >
                                Skip
                              </button>
                            )}
                            <button
                              className="btn btn-sm btn-outline"
                              disabled={busyId === item.transformer_id}
                              onClick={() => handleFlag(item)}
                              title="Report a questionable prediction"
                            >
                              Flag
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {inspectItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <div className="eyebrow">Feedback Loop</div>
            <h3>Log Inspection Result — {inspectItem.transformer_id}</h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 0 }}>
              Submitting this inspection immediately updates visit history and retrains the model.
            </p>
            <form onSubmit={handleLogInspection}>
              <div className="field">
                <label htmlFor="outcome-select">Inspection Outcome</label>
                <select
                  id="outcome-select"
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value as typeof outcome)}
                >
                  <option value="healthy">Healthy — no immediate issue</option>
                  <option value="minor_wear">Minor wear — monitor next cycle</option>
                  <option value="defect_found">Defect / incipient fault caught!</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="insp-note">Engineer Note (optional, max 300 chars)</label>
                <textarea
                  id="insp-note"
                  rows={3}
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Bushing oil leak repaired, load balanced across feeder"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setInspectItem(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busyId === inspectItem.transformer_id}
                >
                  {busyId === inspectItem.transformer_id ? 'Retraining...' : 'Save & Retrain Model'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
