import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { BacktestView } from './components/BacktestView';
import { CustomCursor } from './components/CustomCursor';
import { DataView } from './components/DataView';
import { ImpactView } from './components/ImpactView';
import { PlannerView } from './components/PlannerView';
import { SecurityView } from './components/SecurityView';
import { Stage2View } from './components/Stage2View';
import type { MetaResponse, User } from './types';

type Tab = 'planner' | 'backtest' | 'stage2' | 'data' | 'impact' | 'security';
type ThemeId =
  | 'odisha'
  | 'matcha'
  | 'espresso'
  | 'lavender'
  | 'coastal'
  | 'terracotta'
  | 'sakura'
  | 'forest'
  | 'midnight'
  | 'night'
  | 'honey'
  | 'daylight';

const THEMES: Array<{ id: ThemeId; label: string }> = [
  { id: 'odisha', label: 'Paper' },
  { id: 'matcha', label: 'Matcha' },
  { id: 'espresso', label: 'Espresso' },
  { id: 'lavender', label: 'Lavender' },
  { id: 'coastal', label: 'Coastal' },
  { id: 'terracotta', label: 'Terracotta' },
  { id: 'sakura', label: 'Sakura' },
  { id: 'forest', label: 'Sage' },
  { id: 'honey', label: 'Honey' },
  { id: 'daylight', label: 'Crisp' },
  { id: 'midnight', label: 'Midnight' },
  { id: 'night', label: 'Charcoal' },
];

const HERO_TAGLINES = [
  '100% Local CPU ML · Zero Third-Party AI APIs',
  'Risk × Impact Ranking · 1-in-5 Exploration',
  'Human-Approved Visits · SHA-256 Audit Chain',
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [tab, setTab] = useState<Tab>('planner');
  const [showPassword, setShowPassword] = useState(false);
  const [taglineIdx, setTaglineIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTaglineIdx((i) => (i + 1) % HERO_TAGLINES.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, []);
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = window.localStorage.getItem('gridpulse_theme') as ThemeId | null;
    return saved && THEMES.some((t) => t.id === saved) ? saved : 'odisha';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('gridpulse_theme', theme);
  }, [theme]);

  // Login form state
  const [username, setUsername] = useState('engineer');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const loadMeta = useCallback(async () => {
    const m = await api.meta();
    setMeta(m);
  }, []);

  useEffect(() => {
    api
      .me()
      .then(async (res) => {
        if (res.authenticated && res.user) {
          setUser(res.user);
          await loadMeta();
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, [loadMeta]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await api.login(username, password);
      setUser(res.user);
      setPassword('');
      await loadMeta();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setMeta(null);
      setTab('planner');
    }
  }

  if (!authChecked) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: 'var(--navy)' }}>
        Loading GridPulse Odisha...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="auth-shell">
        <CustomCursor />
        <div className="auth-hero">
          <div>
            <div className="eyebrow">Odisha Energy Innovation Hackathon 2027 · Problem 4</div>
            <h1 className="reveal">
              Predictive maintenance for{' '}
              <span className="hero-headline-accent">Odisha&apos;s distribution transformers</span>
            </h1>
            <div style={{ minHeight: 22, marginBottom: 10 }}>
              <span key={taglineIdx} className="animated-tagline">
                {HERO_TAGLINES[taglineIdx]}
              </span>
            </div>
            <p className="reveal reveal-delay-1">
              A weekly planner that tells power engineers which transformers to inspect first —
              and gets smarter after every inspection. Built 100% free with local CPU ML and
              defense-in-depth security.
            </p>
            <div className="hero-points reveal reveal-delay-2">
              <div className="hero-point">
                <div className="hero-point-num">1</div>
                <div>
                  <strong>Risk × Consumers Affected</strong>
                  <div style={{ fontSize: '0.86rem', color: '#cbd8ee' }}>
                    Gradient-boosted scoring weighted by people impacted, with plain-English reasons.
                  </div>
                </div>
              </div>
              <div className="hero-point">
                <div className="hero-point-num">2</div>
                <div>
                  <strong>1-in-5 Blind-Spot Exploration</strong>
                  <div style={{ fontSize: '0.86rem', color: '#cbd8ee' }}>
                    Reserves ~20% of weekly visits for little-known rural units to self-correct.
                  </div>
                </div>
              </div>
              <div className="hero-point">
                <div className="hero-point-num">3</div>
                <div>
                  <strong>Masked Data &amp; Verified Security</strong>
                  <div style={{ fontSize: '0.86rem', color: '#cbd8ee' }}>
                    scrypt auth, HttpOnly Strict cookies, PII upload guard, and SHA-256 audit log.
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div style={{ fontSize: '0.82rem', color: '#9fb3d4' }}>
            Team <strong>void Crack()</strong> · VSSUT, Burla · Zero paid APIs or GPU required
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-theme-corner">
            <select
              aria-label="Color theme"
              className="theme-select theme-select-light"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
            >
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  Theme: {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="auth-card">
            <div className="eyebrow">Local Engineer Portal</div>
            <h2>Sign in to GridPulse</h2>
            <p className="auth-sub">Authenticated via salted scrypt + HttpOnly Strict cookie</p>

            {loginError && <div className="alert alert-error">{loginError}</div>}

            <form onSubmit={handleLogin}>
              <div className="field">
                <label htmlFor="login-user">Username</label>
                <input
                  id="login-user"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="login-pass">Password</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    id="login-pass"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowPassword((s) => !s)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '10px 14px' }}
                disabled={loggingIn}
              >
                {loggingIn ? 'Verifying...' : 'Sign In Securely'}
              </button>
            </form>

            <div className="demo-box">
              <div>
                <strong>Demo Engineer:</strong> <code>engineer</code> / <code>OdishaGrid#2027</code>
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>Read-Only Reviewer:</strong> <code>reviewer</code> /{' '}
                <code>ReviewOnly#2027</code>
              </div>
              <div style={{ marginTop: 6, fontSize: '0.76rem' }}>
                Override via <code>ENGINEER_PASSWORD</code> and <code>VIEWER_PASSWORD</code> env
                vars.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <CustomCursor />
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">GP</div>
          <div>
            <div className="brand-title">GridPulse Odisha</div>
            <div className="brand-sub">Team void Crack() · Predictive Maintenance</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Main navigation">
          <button
            className={`nav-tab ${tab === 'planner' ? 'active' : ''}`}
            onClick={() => setTab('planner')}
          >
            Weekly Planner
          </button>
          <button
            className={`nav-tab ${tab === 'backtest' ? 'active' : ''}`}
            onClick={() => setTab('backtest')}
          >
            Backtest &amp; Replay
          </button>
          <button
            className={`nav-tab ${tab === 'stage2' ? 'active' : ''}`}
            onClick={() => setTab('stage2')}
          >
            Stage 2 Rubric
          </button>
          <button
            className={`nav-tab ${tab === 'data' ? 'active' : ''}`}
            onClick={() => setTab('data')}
          >
            Data &amp; Assets
          </button>
          <button
            className={`nav-tab ${tab === 'impact' ? 'active' : ''}`}
            onClick={() => setTab('impact')}
          >
            Impact
          </button>
          <button
            className={`nav-tab ${tab === 'security' ? 'active' : ''}`}
            onClick={() => setTab('security')}
          >
            Security &amp; Audit
          </button>
        </nav>

        <div className="user-area">
          <select
            aria-label="Color theme"
            className="theme-select"
            value={theme}
            onChange={(e) => setTheme(e.target.value as ThemeId)}
          >
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <span style={{ fontSize: '0.82rem' }}>{user.displayName}</span>
          <span className={`role-pill ${user.role}`}>{user.role}</span>
          <button className="btn btn-ghost-light btn-sm" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="main-content">
        <div key={tab} className="tab-stage">
        {!meta ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading workspace...</p>
        ) : tab === 'planner' ? (
          <PlannerView meta={meta} user={user} onModelUpdated={loadMeta} />
        ) : tab === 'backtest' ? (
          <BacktestView meta={meta} />
        ) : tab === 'stage2' ? (
          <Stage2View user={user} />
        ) : tab === 'data' ? (
          <DataView meta={meta} user={user} onDatasetChanged={loadMeta} />
        ) : tab === 'impact' ? (
          <ImpactView />
        ) : (
          <SecurityView />
        )}
        </div>
      </main>

      <footer className="app-footer">
        Odisha Energy Innovation Hackathon 2027 · Stage 2 Prototype · 100% Free Local CPU Stack ·
        Masked Data Only (Zero PII) · Human-Approved Maintenance Plans
      </footer>
    </div>
  );
}
