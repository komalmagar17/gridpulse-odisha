import { useEffect, useState } from 'react';
import { api } from '../api';
import { COPY, type Lang } from '../i18n';
import type { MetaResponse, TransformerHistoryPoint, TransformerRow, User } from '../types';

interface Props {
  meta: MetaResponse;
  user: User;
  lang: Lang;
  onDatasetChanged: () => void;
}

export function DataView({ meta, user, lang, onDatasetChanged }: Props) {
  const L = COPY[lang].data;
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<TransformerRow[]>([]);
  const [selected, setSelected] = useState<{
    transformer: TransformerRow;
    history: TransformerHistoryPoint[];
  } | null>(null);
  const [uploadMsg, setUploadMsg] = useState('');
  const [uploadErr, setUploadErr] = useState('');
  const [uploading, setUploading] = useState(false);

  const isEngineer = user.role === 'engineer';

  useEffect(() => {
    let active = true;
    api.transformers(search).then((res) => {
      if (active) setRows(res.transformers);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [search, meta.totalRecords]);

  async function openUnit(id: string) {
    try {
      const detail = await api.transformerDetail(id);
      setSelected(detail);
    } catch {
      // ignore
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadErr('');
    setUploadMsg('');
    if (file.size > 5 * 1024 * 1024) {
      setUploadErr('File exceeds 5 MB safety limit.');
      return;
    }
    setUploading(true);
    try {
      const text = await file.text();
      const res = await api.uploadCsv(text, file.name);
      setUploadMsg(
        `Uploaded & verified PII-free: ${res.meta.numTransformers} transformers, ${res.meta.totalRecords} rows. Model retrained.`
      );
      onDatasetChanged();
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Upload rejected');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleReset() {
    setUploadErr('');
    setUploadMsg('');
    try {
      await api.resetDemo();
      setUploadMsg('Reset to default masked Odisha demo dataset (160 transformers, 26 weeks).');
      onDatasetChanged();
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Reset failed');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">{L.eyebrow}</div>
          <h1>{L.title}</h1>
          <p>
            {meta.source} · {meta.numTransformers} units ·{' '}
            {meta.totalRecords.toLocaleString()} records · {meta.totalFailures} failures
          </p>
        </div>
      </div>

      {isEngineer && (
        <div className="card">
          <div className="card-title">
            <span>Upload Masked CSV (PII Guard Protected)</span>
            <span className="badge badge-approved">No personal data allowed</span>
          </div>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 0 }}>
            Required columns: <code>transformer_id</code>, <code>age_years</code>,{' '}
            <code>load_pct</code>, <code>failure</code>. Optional: <code>week</code>,{' '}
            <code>season</code>, <code>division</code>, <code>feeder_type</code>,{' '}
            <code>consumers_served</code>, <code>days_since_inspection</code>,{' '}
            <code>inspection_count</code>. Uploads containing email, phone, or Aadhaar patterns are
            automatically blocked and logged.
          </p>
          {uploadErr && <div className="alert alert-error">{uploadErr}</div>}
          {uploadMsg && <div className="alert alert-success">{uploadMsg}</div>}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={uploading}
              onChange={handleFileChange}
            />
            <button className="btn btn-outline btn-sm" onClick={handleReset}>
              Reset to Odisha Demo Data
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-title">
          <span>Masked Asset Registry ({rows.length})</span>
          <input
            type="text"
            placeholder="Search ID, division, feeder..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 240 }}
          />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Transformer</th>
                <th>Division</th>
                <th>Feeder</th>
                <th>Rating</th>
                <th>Age (yrs)</th>
                <th>Consumers</th>
                <th>Latest Load</th>
                <th>Checks</th>
                <th>Prior Faults</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 60).map((t) => (
                <tr key={t.transformer_id}>
                  <td className="tx-id">{t.transformer_id}</td>
                  <td>{t.division}</td>
                  <td>{t.feeder_type}</td>
                  <td>{t.kva_rating} kVA</td>
                  <td>{t.age_years}</td>
                  <td>{t.consumers_served}</td>
                  <td>{t.latest_load_pct !== null ? `${t.latest_load_pct}%` : '-'}</td>
                  <td>{t.inspection_count}</td>
                  <td>{t.prior_failures}</td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => openUnit(t.transformer_id)}>
                      History
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 60 && (
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 0 }}>
            Showing first 60 of {rows.length} units. Narrow search to view specific transformers.
          </p>
        )}
      </div>

      {selected && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: 620 }}>
            <div className="eyebrow">Unit Telemetry</div>
            <h3>
              {selected.transformer.transformer_id} — {selected.transformer.division}
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
              {selected.transformer.kva_rating} kVA · {selected.transformer.feeder_type} ·{' '}
              {selected.transformer.consumers_served} consumers served ·{' '}
              {selected.transformer.age_years} yrs old
            </p>
            <svg viewBox="0 0 560 170" style={{ width: '100%', height: 'auto' }}>
              {[25, 50, 75, 100, 125].map((val) => {
                const y = 145 - (val / 135) * 125;
                return (
                  <g key={val}>
                    <line x1="36" x2="544" y1={y} y2={y} stroke="#e6edf5" />
                    <text x="30" y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                      {val}%
                    </text>
                  </g>
                );
              })}
              <path
                d={selected.history
                  .map((h, i) => {
                    const x =
                      selected.history.length <= 1
                        ? 290
                        : 36 + (i / (selected.history.length - 1)) * 508;
                    const y = 145 - (Math.min(135, h.load_pct) / 135) * 125;
                    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#1a2b56"
                strokeWidth="2.5"
              />
              {selected.history.map((h, i) => {
                if (!h.failure) return null;
                const x =
                  selected.history.length <= 1
                    ? 290
                    : 36 + (i / (selected.history.length - 1)) * 508;
                const y = 145 - (Math.min(135, h.load_pct) / 135) * 125;
                return <circle key={h.week} cx={x} cy={y} r="5" fill="#b91c1c" />;
              })}
            </svg>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Blue line: weekly load % · Red dots: recorded failure events
              </span>
              <button className="btn btn-primary btn-sm" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
