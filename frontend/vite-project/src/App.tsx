import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { BacktestView } from './components/BacktestView';
import { CustomCursor } from './components/CustomCursor';
import { DataView } from './components/DataView';
import { ImpactView } from './components/ImpactView';
import { PlannerView } from './components/PlannerView';
import { SecurityView } from './components/SecurityView';
import { Stage2View } from './components/Stage2View';
import { COPY, LANG_OPTIONS, type Lang } from './i18n';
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
  { id: 'midnight', label: 'Night (Midnight)' },
  { id: 'night', label: 'Dark (Charcoal)' },
];

const DARK_THEMES: Set<ThemeId> = new Set(['midnight', 'night']);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [tab, setTab] = useState<Tab>('planner');
  const [showPassword, setShowPassword] = useState(false);
  const [taglineIdx, setTaglineIdx] = useState(0);
  const [lastLightTheme, setLastLightTheme] = useState<ThemeId>(() => {
    const saved = window.localStorage.getItem('gridpulse_last_light') as ThemeId | null;
    return saved && !DARK_THEMES.has(saved) && THEMES.some((t) => t.id === saved) ? saved : 'odisha';
  });
  const [lastDarkTheme, setLastDarkTheme] = useState<ThemeId>(() => {
    const saved = window.localStorage.getItem('gridpulse_last_dark') as ThemeId | null;
    return saved && DARK_THEMES.has(saved) ? saved : 'night';
  });
  const [lang, setLang] = useState<Lang>(() => {
    const saved = window.localStorage.getItem('gridpulse_lang');
    return saved === 'or' || saved === 'hi' ? saved : 'en';
  });

  useEffect(() => {
    window.localStorage.setItem('gridpulse_lang', lang);
  }, [lang]);

  const t = COPY[lang];

  useEffect(() => {
    const id = window.setInterval(() => {
      setTaglineIdx((i) => (i + 1) % t.taglines.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [t.taglines.length]);
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = window.localStorage.getItem('gridpulse_theme') as ThemeId | null;
    return saved && THEMES.some((t) => t.id === saved) ? saved : 'odisha';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('gridpulse_theme', theme);
    if (DARK_THEMES.has(theme)) {
      setLastDarkTheme(theme);
      window.localStorage.setItem('gridpulse_last_dark', theme);
    } else {
      setLastLightTheme(theme);
      window.localStorage.setItem('gridpulse_last_light', theme);
    }
  }, [theme]);

  const isDarkMode = DARK_THEMES.has(theme);
  const toggleDarkLight = () => setTheme(isDarkMode ? lastLightTheme : lastDarkTheme);

  const SunMoonIcon = () =>
    isDarkMode ? (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
    ) : (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );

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
            <div className="eyebrow">{t.eyebrow}</div>
            <h1 className="reveal">
              {t.heroTitleA}{' '}
              <span className="hero-headline-accent">{t.heroTitleB}</span>
            </h1>
            <div style={{ minHeight: 22, marginBottom: 10 }}>
              <span key={`${lang}-${taglineIdx}`} className="animated-tagline">
                {t.taglines[taglineIdx]}
              </span>
            </div>
            <p className="reveal reveal-delay-1">{t.heroDesc}</p>
            <div className="hero-points reveal reveal-delay-2">
              <div className="hero-point">
                <div className="hero-point-num">1</div>
                <div>
                  <strong>{t.p1Title}</strong>
                  <div style={{ fontSize: '0.86rem', color: '#cbd8ee' }}>{t.p1Desc}</div>
                </div>
              </div>
              <div className="hero-point">
                <div className="hero-point-num">2</div>
                <div>
                  <strong>{t.p2Title}</strong>
                  <div style={{ fontSize: '0.86rem', color: '#cbd8ee' }}>{t.p2Desc}</div>
                </div>
              </div>
              <div className="hero-point">
                <div className="hero-point-num">3</div>
                <div>
                  <strong>{t.p3Title}</strong>
                  <div style={{ fontSize: '0.86rem', color: '#cbd8ee' }}>{t.p3Desc}</div>
                </div>
              </div>
            </div>
          </div>
          <div style={{ fontSize: '0.82rem', color: '#9fb3d4' }}>
            Team <strong>void Crack()</strong> · VSSUT, Burla · Zero paid APIs or GPU required
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-theme-corner" style={{ display: 'flex', gap: 6 }}>
            <select
              aria-label="Language"
              className="theme-select theme-select-light"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
            >
              {LANG_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="theme-circle-toggle theme-circle-toggle-light"
              onClick={toggleDarkLight}
              aria-label={isDarkMode ? 'Switch to Light mode' : 'Switch to Dark mode'}
              title={isDarkMode ? 'Switch to Light mode' : 'Switch to Dark mode'}
            >
              <SunMoonIcon />
            </button>
            <select
              aria-label="Color theme"
              className="theme-select theme-select-light"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
            >
              {THEMES.map((th) => (
                <option key={th.id} value={th.id}>
                  Theme: {th.label}
                </option>
              ))}
            </select>
          </div>
          <div className="auth-card">
            <div className="eyebrow">{t.portalEyebrow}</div>
            <h2>{t.signInTitle}</h2>
            <p className="auth-sub">{t.signInSub}</p>

            {loginError && <div className="alert alert-error">{loginError}</div>}

            <form onSubmit={handleLogin}>
              <div className="field">
                <label htmlFor="login-user">{t.username}</label>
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
                <label htmlFor="login-pass">{t.password}</label>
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
                    {showPassword ? t.hide : t.show}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '10px 14px' }}
                disabled={loggingIn}
              >
                {loggingIn ? t.signingIn : t.signInBtn}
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
            <div className="brand-sub">{t.brandSub}</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Main navigation">
          <button
            className={`nav-tab ${tab === 'planner' ? 'active' : ''}`}
            onClick={() => setTab('planner')}
          >
            {t.tabs.planner}
          </button>
          <button
            className={`nav-tab ${tab === 'backtest' ? 'active' : ''}`}
            onClick={() => setTab('backtest')}
          >
            {t.tabs.backtest}
          </button>
          <button
            className={`nav-tab ${tab === 'stage2' ? 'active' : ''}`}
            onClick={() => setTab('stage2')}
          >
            {t.tabs.stage2}
          </button>
          <button
            className={`nav-tab ${tab === 'data' ? 'active' : ''}`}
            onClick={() => setTab('data')}
          >
            {t.tabs.data}
          </button>
          <button
            className={`nav-tab ${tab === 'impact' ? 'active' : ''}`}
            onClick={() => setTab('impact')}
          >
            {t.tabs.impact}
          </button>
          <button
            className={`nav-tab ${tab === 'security' ? 'active' : ''}`}
            onClick={() => setTab('security')}
          >
            {t.tabs.security}
          </button>
        </nav>

        <div className="user-area">
          <select
            aria-label="Language"
            className="theme-select"
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
          >
            {LANG_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="theme-circle-toggle"
            onClick={toggleDarkLight}
            aria-label={isDarkMode ? 'Switch to Light mode' : 'Switch to Dark mode'}
            title={isDarkMode ? 'Switch to Light mode' : 'Switch to Dark mode'}
          >
            <SunMoonIcon />
          </button>
          <select
            aria-label="Color theme"
            className="theme-select"
            value={theme}
            onChange={(e) => setTheme(e.target.value as ThemeId)}
          >
            {THEMES.map((th) => (
              <option key={th.id} value={th.id}>
                {th.label}
              </option>
            ))}
          </select>
          <span style={{ fontSize: '0.82rem' }}>{user.displayName}</span>
          <span className={`role-pill ${user.role}`}>{user.role}</span>
          <button className="btn btn-ghost-light btn-sm" onClick={handleLogout}>
            {t.signOut}
          </button>
        </div>
      </header>

      <main className="main-content">
        <div key={tab} className="tab-stage">
        {!meta ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading workspace...</p>
        ) : tab === 'planner' ? (
          <PlannerView meta={meta} user={user} lang={lang} onModelUpdated={loadMeta} />
        ) : tab === 'backtest' ? (
          <BacktestView meta={meta} lang={lang} />
        ) : tab === 'stage2' ? (
          <Stage2View user={user} lang={lang} />
        ) : tab === 'data' ? (
          <DataView meta={meta} user={user} lang={lang} onDatasetChanged={loadMeta} />
        ) : tab === 'impact' ? (
          <ImpactView lang={lang} />
        ) : (
          <SecurityView lang={lang} />
        )}
        </div>
      </main>

      <footer className="app-footer">{t.footer}</footer>
    </div>
  );
}
