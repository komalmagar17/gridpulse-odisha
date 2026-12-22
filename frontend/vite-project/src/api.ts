import type {
  BacktestResponse,
  MetaResponse,
  OfficialSummaryResponse,
  PlannerResponse,
  SecurityStatusResponse,
  TransformerHistoryPoint,
  TransformerRow,
  User,
} from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) msg = data.error;
      if (data?.findings?.length) {
        msg += ` — ${data.findings.map((f: { reason: string }) => f.reason).join('; ')}`;
      }
    } catch {
      // ignore non-json error
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  me: () => request<{ authenticated: boolean; user: User | null }>('/api/auth/me'),
  login: (username: string, password: string) =>
    request<{ authenticated: boolean; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  meta: () => request<MetaResponse>('/api/meta'),
  planner: (params: { week: number; topN: number; division: string; explorationRatio: number }) =>
    request<PlannerResponse>(
      `/api/planner?week=${params.week}&topN=${params.topN}&division=${encodeURIComponent(
        params.division
      )}&explorationRatio=${params.explorationRatio}`
    ),
  updateStatus: (week: number, transformerId: string, status: string, note: string) =>
    request<{ ok: boolean }>(`/api/planner/${week}/${encodeURIComponent(transformerId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    }),
  flagPrediction: (week: number, transformerId: string, reason: string) =>
    request<{ ok: boolean; auditSeq: number }>(
      `/api/planner/${week}/${encodeURIComponent(transformerId)}/flag`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    ),
  approveWeek: (week: number, transformerIds: string[]) =>
    request<{ ok: boolean; approvedCount: number }>(`/api/planner/${week}/approve-all`, {
      method: 'POST',
      body: JSON.stringify({ transformerIds }),
    }),
  logInspection: (payload: {
    week: number;
    transformer_id: string;
    outcome: 'healthy' | 'minor_wear' | 'defect_found';
    note: string;
  }) =>
    request<{ ok: boolean; modelRetrained: boolean }>('/api/inspections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  backtest: (params: { splitWeek: number; topN: number; explorationRatio: number }) =>
    request<BacktestResponse>(
      `/api/backtest?splitWeek=${params.splitWeek}&topN=${params.topN}&explorationRatio=${params.explorationRatio}`
    ),
  transformers: (search = '') =>
    request<{ total: number; transformers: TransformerRow[] }>(
      `/api/transformers?search=${encodeURIComponent(search)}`
    ),
  transformerDetail: (id: string) =>
    request<{ transformer: TransformerRow; history: TransformerHistoryPoint[] }>(
      `/api/transformers/${encodeURIComponent(id)}`
    ),
  uploadCsv: (csvText: string, datasetName: string) =>
    request<{ ok: boolean; meta: MetaResponse }>('/api/data/upload', {
      method: 'POST',
      body: JSON.stringify({ csvText, datasetName }),
    }),
  resetDemo: () =>
    request<{ ok: boolean; meta: MetaResponse }>('/api/data/reset-demo', {
      method: 'POST',
    }),
  securityStatus: () => request<SecurityStatusResponse>('/api/security/status'),
  officialSummary: () => request<OfficialSummaryResponse>('/api/official/summary'),
  uploadOfficialTable: (tableName: string, csvText: string, fileName: string) =>
    request<{ ok: boolean }>('/api/official/upload-table', {
      method: 'POST',
      body: JSON.stringify({ tableName, csvText, fileName }),
    }),
};
