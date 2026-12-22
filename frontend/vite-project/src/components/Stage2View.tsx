import { useEffect, useState } from 'react';
import { api } from '../api';
import type { OfficialSummaryResponse, User } from '../types';

interface Props {
  user: User;
}

const TABLES = [
  { key: 'dt_master', label: 'dt_master.csv', desc: 'Masked transformer name, feeder, rating (1,151 rows)' },
  { key: 'dt_peak_loading', label: 'dt_peak_loading.csv', desc: 'May 2026 peak loading (1,029 join master)' },
  { key: 'maintenance_notifications', label: 'maintenance_notifications.csv', desc: 'Date, type, work notes, separate ID (972 rows)' },
  { key: 'candidates', label: 'candidates_329.csv', desc: 'Hidden test candidate names (329 units)' },
];

export function Stage2View({ user }: Props) {
  const [data, setData] = useState<OfficialSummaryResponse | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyTable, setBusyTable] = useState<string | null>(null);

  const isEngineer = user.role === 'engineer';

  async function load() {
    setError('');
    try {
      const res = await api.officialSummary();
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load Appendix 4 summary');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleUpload(tableKey: string, file: File) {
    setError('');
    setNotice('');
    setBusyTable(tableKey);
    try {
      const text = await file.text();
      await api.uploadOfficialTable(tableKey, text, file.name);
      setNotice(`Uploaded & verified PII-free: ${tableKey} (${file.name}). Join report and 329-candidate ranking updated.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusyTable(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">Appendix 4 · Official Problem 4 Schema</div>
          <h1>Stage 2 Submission &amp; Join Audit</h1>
          <p>
            Exact 3-table schema from the Applicant Guide (<code>dt_master</code>,{' '}
            <code>dt_peak_loading</code>, <code>maintenance_notifications</code>) with honest join
            reporting and the <strong>329 candidate ranking</strong> for June–September 2026.
          </p>
        </div>
        <a className="btn btn-accent" href="/api/official/export-candidates" download>
          Download 329 Candidate Ranking CSV
        </a>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {data && (
        <>
          <div className="alert alert-info">
            <strong>Honest Join Status:</strong> {data.joinReport.maintenanceLinkStatus}. Challenge
            data is git-ignored (<code>*.csv</code>, <code>backend/data/</code>) so it is never
            committed to GitHub.
          </div>

          <div className="kpi-grid">
            <div className="kpi-card navy">
              <div className="kpi-label">Master Fleet Scored</div>
              <div className="kpi-value">{data.totalMasterScored.toLocaleString()}</div>
              <div className="kpi-note">dt_master coverage (100%)</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">May 2026 Loading Joined</div>
              <div className="kpi-value">
                {data.joinReport.loadingJoinedToMaster} / {data.joinReport.masterCount}
              </div>
              <div className="kpi-note">
                {data.joinReport.masterMissingLoading} missing (feeder-imputed)
              </div>
            </div>
            <div className="kpi-card highlight">
              <div className="kpi-label">Maintenance Events</div>
              <div className="kpi-value">{data.joinReport.maintenanceRows}</div>
              <div className="kpi-note">
                {data.maintenanceSummary.typeCounts.breakdown} breakdown ·{' '}
                {data.maintenanceSummary.typeCounts.corrective} corrective ·{' '}
                {data.maintenanceSummary.typeCounts.preventive} preventive
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Hidden Test Candidates</div>
              <div className="kpi-value">{data.joinReport.candidateCount}</div>
              <div className="kpi-note">Jun–Sep 2026 ranking window</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-title">Work-Notes Risk Signals Extracted</div>
              <div style={{ display: 'grid', gap: 9 }}>
                {data.maintenanceSummary.topWorkNoteSignals.map((sig) => {
                  const maxC = Math.max(
                    1,
                    ...data.maintenanceSummary.topWorkNoteSignals.map((s) => s.count)
                  );
                  return (
                    <div key={sig.label}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.83rem',
                          marginBottom: 3,
                        }}
                      >
                        <span>{sig.label}</span>
                        <strong>{sig.count} notes</strong>
                      </div>
                      <div
                        style={{
                          width: '100%',
                          height: 7,
                          background: '#e9eff7',
                          borderRadius: 999,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${(sig.count / maxC) * 100}%`,
                            height: '100%',
                            background: 'linear-gradient(90deg, #1a2b56, #c95c2a)',
                            borderRadius: 999,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card">
              <div className="card-title">Appendix 4 Rubric Checklist</div>
              <div style={{ display: 'grid', gap: 8 }}>
                {data.rubricChecklist.map((item) => (
                  <div className="sec-item" key={item.criterion}>
                    <div className="sec-item-head">
                      <span>{item.criterion}</span>
                      <span className="badge badge-approved">{item.status}</span>
                    </div>
                    <div className="sec-item-desc">{item.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {isEngineer && (
            <div className="card">
              <div className="card-title">
                <span>Upload Official Challenge CSVs (Local Only · PII Guarded)</span>
              </div>
              <div className="sec-grid">
                {TABLES.map((t) => (
                  <div className="sec-item" key={t.key}>
                    <div className="sec-item-head">
                      <span className="mono">{t.label}</span>
                    </div>
                    <div className="sec-item-desc" style={{ marginBottom: 8 }}>
                      {t.desc}
                    </div>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      disabled={busyTable === t.key}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUpload(t.key, file);
                        e.target.value = '';
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-title">
              <span>Top 25 Ranked Candidates (Preview of 329 Export)</span>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                Source: {data.source}
              </span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Transformer</th>
                    <th>Feeder</th>
                    <th>Rating</th>
                    <th>May 2026 Peak Load</th>
                    <th>Join Status</th>
                    <th>Risk Score</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topCandidates.map((c) => (
                    <tr key={c.transformer_name}>
                      <td>#{c.rank}</td>
                      <td className="tx-id">{c.transformer_name}</td>
                      <td>{c.feeder}</td>
                      <td>{c.rating} kVA</td>
                      <td>{c.may_2026_peak_loading !== null ? `${c.may_2026_peak_loading}%` : '—'}</td>
                      <td>
                        <span
                          className={`badge ${
                            c.loading_status === 'Joined' ? 'badge-approved' : 'badge-explore'
                          }`}
                        >
                          {c.loading_status}
                        </span>
                      </td>
                      <td>
                        <strong>{c.risk_score}</strong>
                      </td>
                      <td style={{ maxWidth: 280 }}>{c.reason}</td>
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
