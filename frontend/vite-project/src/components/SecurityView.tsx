import { useEffect, useState } from 'react';
import { api } from '../api';
import type { SecurityStatusResponse } from '../types';

export function SecurityView() {
  const [data, setData] = useState<SecurityStatusResponse | null>(null);
  const [error, setError] = useState('');

  async function refresh() {
    setError('');
    try {
      const res = await api.securityStatus();
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not fetch security status');
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">Defense in Depth · Zero Paid Tools</div>
          <h1>Security Controls &amp; Audit Log</h1>
          <p>
            Every action is authenticated, role-checked, rate-limited, and recorded in a
            tamper-evident SHA-256 hash-chained log.
          </p>
        </div>
        <button className="btn btn-outline" onClick={refresh}>
          Re-verify Hash Chain
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {data && (
        <>
          <div className={`alert ${data.auditIntegrity.valid ? 'alert-success' : 'alert-error'}`}>
            <strong>
              Audit Log Integrity:{' '}
              {data.auditIntegrity.valid ? 'VERIFIED INTACT' : 'TAMPERING DETECTED'}
            </strong>{' '}
            — {data.auditIntegrity.checked} / {data.auditIntegrity.total} entries validated with
            chained SHA-256 digests.
          </div>

          <div className="card">
            <div className="card-title">Model &amp; Data-Flow Disclosure (Zero Third-Party AI)</div>
            <div className="sec-grid">
              <div className="sec-item">
                <div className="sec-item-head">
                  <span>Inference Location</span>
                  <span className="badge badge-approved">ON-DEVICE CPU</span>
                </div>
                <div className="sec-item-desc">
                  All risk scoring and Gradient Boosted Tree training runs locally in Node.js. Zero
                  prompts, CSV rows, or transformer IDs leave this machine.
                </div>
              </div>
              <div className="sec-item">
                <div className="sec-item-head">
                  <span>External AI SDKs / APIs</span>
                  <span className="badge badge-approved">NONE</span>
                </div>
                <div className="sec-item-desc">
                  No OpenAI, Gemini, Anthropic, or cloud telemetry endpoints are called at runtime.
                  Every ranking is auditable and repeatable offline.
                </div>
              </div>
              <div className="sec-item">
                <div className="sec-item-head">
                  <span>In-App Prediction Flagging</span>
                  <span className="badge badge-approved">ENABLED</span>
                </div>
                <div className="sec-item-desc">
                  Any signed-in user can flag a questionable ranking inside the Weekly Planner; the
                  report is appended directly to the SHA-256 audit log.
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Active Hardening Controls</div>
            <div className="sec-grid">
              {data.controls.map((c) => (
                <div key={c.name} className="sec-item">
                  <div className="sec-item-head">
                    <span>{c.name}</span>
                    <span className="badge badge-approved">ACTIVE</span>
                  </div>
                  <div className="sec-item-desc">{c.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-title">Recent Security &amp; Approval Events</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Seq</th>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Digest (SHA-256)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentEvents.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ color: 'var(--text-muted)' }}>
                        No events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    data.recentEvents.map((ev) => (
                      <tr key={ev.seq}>
                        <td className="mono">#{ev.seq}</td>
                        <td className="mono">{new Date(ev.timestamp).toLocaleString()}</td>
                        <td>{ev.actor}</td>
                        <td>{ev.role}</td>
                        <td>
                          <span
                            className={`badge ${
                              ev.action.includes('FAILED') ||
                              ev.action.includes('BLOCKED') ||
                              ev.action.includes('DENIED')
                                ? 'badge-danger'
                                : 'badge-pending'
                            }`}
                          >
                            {ev.action}
                          </span>
                        </td>
                        <td className="mono">{ev.target}</td>
                        <td className="mono">{ev.hash.slice(0, 14)}…</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
