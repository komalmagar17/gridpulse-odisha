import { useEffect, useState } from 'react';
import { api } from '../api';
import type { BacktestResponse, MetaResponse } from '../types';

interface Props {
  meta: MetaResponse;
}

const FEATURE_LABELS: Record<string, string> = {
  avg_load_4w: '4-week avg load %',
  load_trend_4w: 'Load rise trend (4w)',
  peak_load_pct: 'Peak overload %',
  oil_temp_c: 'Estimated oil temp (°C)',
  overheat_events: 'Overheat events count',
  days_since_inspection: 'Days since inspection',
  prior_failures: 'Prior failures',
  age_years: 'Transformer age',
  inspection_count: 'Inspection history count',
  is_monsoon: 'Monsoon season flag',
};

export function BacktestView({ meta }: Props) {
  const [splitWeek, setSplitWeek] = useState(meta.splitWeek);
  const [topN, setTopN] = useState(meta.topN);
  const [data, setData] = useState<BacktestResponse | null>(null);
  const [replayIdx, setReplayIdx] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .backtest({ splitWeek, topN, explorationRatio: 0.2 })
      .then((res) => {
        if (!active) return;
        setData(res);
        setReplayIdx(Math.max(0, res.replay.length - 1));
      })
      .catch((e) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Backtest failed');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [splitWeek, topN]);

  const points = data ? data.replay.slice(0, replayIdx + 1) : [];
  const maxY = Math.max(
    1,
    ...(data?.replay.map((p) => Math.max(p.gbm_cumulative, p.baseline_cumulative)) ?? [1])
  );

  // SVG line chart dimensions
  const W = 640;
  const H = 240;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (idx: number, total: number) =>
    total <= 1 ? padL + plotW / 2 : padL + (idx / (total - 1)) * plotW;
  const toY = (val: number) => padT + plotH - (val / maxY) * plotH;

  const gbmPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i, data?.replay.length || 1)} ${toY(p.gbm_cumulative)}`)
    .join(' ');
  const basePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i, data?.replay.length || 1)} ${toY(p.baseline_cumulative)}`)
    .join(' ');

  const currentPoint = points[points.length - 1];

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">Temporal Validation · Unseen Months</div>
          <h1>Model vs Oldest-First Baseline</h1>
          <p>
            Strict time split: train only on earlier weeks, then replay weekly plans on later weeks
            the model has never seen.
          </p>
        </div>
      </div>

      <div className="controls-bar">
        <div className="control-group">
          <label htmlFor="split-select">Train through:</label>
          <select
            id="split-select"
            value={splitWeek}
            onChange={(e) => setSplitWeek(Number(e.target.value))}
          >
            {[10, 12, 14, 16, 18].filter((w) => w < meta.weeks.length - 1).map((w) => (
              <option key={w} value={w}>
                Week {w} (test on unseen later weeks)
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="bt-topn">Weekly Visits:</label>
          <select id="bt-topn" value={topN} onChange={(e) => setTopN(Number(e.target.value))}>
            {[10, 15, 20, 25].map((n) => (
              <option key={n} value={n}>
                Top {n} / week
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p style={{ color: 'var(--text-muted)' }}>Running week-by-week replay...</p>}

      {data && !loading && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card navy">
              <div className="kpi-label">GBM Failures Caught</div>
              <div className="kpi-value">
                {data.gbmFailuresCaught} / {data.totalTestFailures}
              </div>
              <div className="kpi-note">{data.gbmHitRatePct}% hit rate on unseen weeks</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Oldest-First Baseline</div>
              <div className="kpi-value">
                {data.baselineFailuresCaught} / {data.totalTestFailures}
              </div>
              <div className="kpi-note">{data.baselineHitRatePct}% hit rate, same visits</div>
            </div>
            <div className="kpi-card highlight">
              <div className="kpi-label">Improvement Lift</div>
              <div className="kpi-value">{data.liftFactor}×</div>
              <div className="kpi-note">More real failures caught per crew visit</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Consumers Spared Outage</div>
              <div className="kpi-value">{data.gbmConsumersProtected.toLocaleString()}</div>
              <div className="kpi-note">
                vs {data.baselineConsumersProtected.toLocaleString()} baseline
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-title">
                <span>Cumulative Failures Caught (Replay)</span>
                <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                  <span style={{ color: 'var(--navy)' }}>● GBM + Explore</span>
                  {'  '}
                  <span style={{ color: '#94a3b8' }}>● Oldest-First</span>
                </span>
              </div>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                style={{ width: '100%', height: 'auto', display: 'block' }}
                role="img"
                aria-label="Cumulative failures caught chart"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + plotH * (1 - t);
                  return (
                    <g key={t}>
                      <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="#e6edf5" strokeWidth="1" />
                      <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">
                        {Math.round(maxY * t)}
                      </text>
                    </g>
                  );
                })}
                {basePath && (
                  <path
                    d={basePath}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                  />
                )}
                {gbmPath && (
                  <path d={gbmPath} fill="none" stroke="#1a2b56" strokeWidth="3.2" />
                )}
                {points.map((p, i) => (
                  <g key={p.week}>
                    <circle
                      cx={toX(i, data.replay.length)}
                      cy={toY(p.gbm_cumulative)}
                      r="4"
                      fill="#c95c2a"
                    />
                    <text
                      x={toX(i, data.replay.length)}
                      y={H - 10}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#64748b"
                    >
                      W{p.week}
                    </text>
                  </g>
                ))}
              </svg>

              <div style={{ marginTop: 12 }}>
                <label
                  htmlFor="replay-slider"
                  style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--navy)' }}
                >
                  Replay Through Week {currentPoint?.week ?? '-'}:{' '}
                  <span style={{ color: 'var(--accent)' }}>
                    GBM {currentPoint?.gbm_cumulative ?? 0} vs Baseline{' '}
                    {currentPoint?.baseline_cumulative ?? 0}
                  </span>
                </label>
                <input
                  id="replay-slider"
                  type="range"
                  min={0}
                  max={Math.max(0, data.replay.length - 1)}
                  value={replayIdx}
                  onChange={(e) => setReplayIdx(Number(e.target.value))}
                  style={{ width: '100%', marginTop: 6 }}
                />
              </div>
            </div>

            <div className="card">
              <div className="card-title">
                <span>Top Risk Drivers (Feature Importance)</span>
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                {data.featureImportances.slice(0, 8).map((fi) => {
                  const pct = Math.round(fi.importance * 1000) / 10;
                  return (
                    <div key={fi.feature}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.83rem',
                          marginBottom: 3,
                        }}
                      >
                        <span>{FEATURE_LABELS[fi.feature] || fi.feature}</span>
                        <strong>{pct}%</strong>
                      </div>
                      <div
                        style={{
                          width: '100%',
                          height: 8,
                          background: '#e9eff7',
                          borderRadius: 999,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(100, pct * 2.2)}%`,
                            height: '100%',
                            background: 'linear-gradient(90deg, #1a2b56, #157f97)',
                            borderRadius: 999,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Week-by-Week Replay Log</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Week</th>
                    <th>Season</th>
                    <th>Real Failures</th>
                    <th>GBM Caught</th>
                    <th>Explore Hits</th>
                    <th>Baseline Caught</th>
                    <th>GBM Cumulative</th>
                    <th>Baseline Cumulative</th>
                  </tr>
                </thead>
                <tbody>
                  {data.replay.map((r) => (
                    <tr key={r.week}>
                      <td className="tx-id">Week {r.week}</td>
                      <td>{r.season}</td>
                      <td>{r.total_failures}</td>
                      <td>
                        <strong style={{ color: 'var(--navy)' }}>{r.gbm_caught}</strong>
                      </td>
                      <td>{r.exploration_hits}</td>
                      <td>{r.baseline_caught}</td>
                      <td>{r.gbm_cumulative}</td>
                      <td>{r.baseline_cumulative}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
