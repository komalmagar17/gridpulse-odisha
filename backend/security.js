/**
 * Security utilities — zero external dependencies (Node built-in crypto/fs).
 * Implements:
 * - Salted scrypt password hashing & constant-time comparison
 * - HMAC-SHA256 signed HttpOnly SameSite=Strict session cookies
 * - Sliding-window rate limiting
 * - Security response headers (CSP, X-Frame-Options, nosniff, etc.)
 * - CSV formula-injection neutralization & strict PII guard
 * - SHA-256 hash-chained append-only audit log
 */

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const SESSION_COOKIE_NAME = "gridwatch_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

// Ephemeral CSPRNG secret if SESSION_SECRET is not provided via environment.
// For persistent multi-restart deployments, set SESSION_SECRET in env.
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString("hex");

const SESSION_SECRET_SOURCE =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
    ? "environment"
    : "ephemeral-csprng";

// --- Password Hashing (scrypt) ---
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

// --- Session Tokens (HMAC-SHA256) ---
const revokedTokens = new Set();

function signSession(payload) {
  const full = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString("hex"),
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

function verifySession(token) {
  if (!token || typeof token !== "string") return null;
  if (revokedTokens.has(token)) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(body)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function revokeSession(token) {
  if (token) revokedTokens.add(token);
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return out;
  cookieHeader.split(";").forEach((part) => {
    const eq = part.indexOf("=");
    if (eq <= 0) return;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    out[k] = decodeURIComponent(v);
  });
  return out;
}

function setSessionCookie(res, token) {
  const isProd = process.env.NODE_ENV === "production";
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isProd) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function clearSessionCookie(res) {
  const isProd = process.env.NODE_ENV === "production";
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
  ];
  if (isProd) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

// --- Security Headers Middleware ---
function securityHeaders(_req, res, next) {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ")
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  next();
}

// --- Sliding-Window Rate Limiter ---
function createRateLimiter({ windowMs, max, message }) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const entry = buckets.get(key) || [];
    const recent = entry.filter((ts) => now - ts < windowMs);
    if (recent.length >= max) {
      res.setHeader("Retry-After", String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({
        error: message || "Too many requests. Please slow down and try again.",
      });
    }
    recent.push(now);
    buckets.set(key, recent);
    // Periodic cleanup
    if (buckets.size > 1000) {
      for (const [k, list] of buckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) buckets.delete(k);
      }
    }
    next();
  };
}

// --- CSV Safety & PII Guard ---
const PII_HEADER_PATTERNS = [
  /email/i,
  /phone/i,
  /mobile/i,
  /aadhaar/i,
  /aadhar/i,
  /pan_no/i,
  /consumer_name/i,
  /customer_name/i,
  /full_name/i,
  /address/i,
  /dob/i,
  /password/i,
  /ssn/i,
];

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/;
const AADHAAR_RE = /(?<!\d)\d{4}[\s-]\d{4}[\s-]\d{4}(?!\d)/;

function neutralizeCsvCell(val) {
  const str = String(val ?? "");
  const trimmed = str.replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  if (/[",]/.test(trimmed)) {
    return `"${trimmed.replace(/"/g, '""')}"`;
  }
  return trimmed;
}

function scanCsvForPii(headers, rows) {
  const findings = [];
  for (const h of headers) {
    if (PII_HEADER_PATTERNS.some((re) => re.test(h))) {
      findings.push({ type: "header", field: h, reason: "Column name resembles personal data (PII)" });
    }
  }
  const sample = rows.slice(0, 200);
  let emailHits = 0;
  let phoneHits = 0;
  let aadhaarHits = 0;
  for (const row of sample) {
    for (const val of Object.values(row)) {
      const s = String(val ?? "");
      if (!s) continue;
      if (EMAIL_RE.test(s)) emailHits++;
      if (PHONE_RE.test(s)) phoneHits++;
      if (AADHAAR_RE.test(s)) aadhaarHits++;
    }
  }
  if (emailHits > 0) findings.push({ type: "content", field: "email", reason: `${emailHits} email-like value(s) detected` });
  if (phoneHits > 0) findings.push({ type: "content", field: "phone", reason: `${phoneHits} phone-like 10-digit value(s) detected` });
  if (aadhaarHits > 0) findings.push({ type: "content", field: "aadhaar", reason: `${aadhaarHits} Aadhaar-like 12-digit pattern(s) detected` });
  return findings;
}

function parseCsvSafe(csvText) {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error("CSV must include a header row and at least one data row.");
  }

  const splitLine = (line) => {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, "_"));
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitLine(lines[i]);
    if (cells.length === 0) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      // Strip leading formula guard if someone re-uploads an exported file
      obj[h] = (cells[idx] ?? "").slice(0, 120);
    });
    rows.push(obj);
  }
  return { headers, rows };
}

// --- Tamper-Evident SHA-256 Hash-Chained Audit Log ---
const DATA_DIR = path.join(__dirname, "data");
const AUDIT_LOG_PATH = path.join(DATA_DIR, "audit.jsonl");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readAuditEntries() {
  ensureDataDir();
  if (!fs.existsSync(AUDIT_LOG_PATH)) return [];
  const raw = fs.readFileSync(AUDIT_LOG_PATH, "utf8");
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function appendAudit({ actor, role, action, target, details = {}, ip = "local" }) {
  ensureDataDir();
  const entries = readAuditEntries();
  const prevHash = entries.length > 0 ? entries[entries.length - 1].hash : "GENESIS";
  const record = {
    seq: entries.length + 1,
    timestamp: new Date().toISOString(),
    actor: String(actor || "anonymous").slice(0, 64),
    role: String(role || "none").slice(0, 32),
    action: String(action).slice(0, 64),
    target: String(target || "-").slice(0, 80),
    ip: String(ip).slice(0, 45),
    details,
    prevHash,
  };
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(record))
    .digest("hex");
  const full = { ...record, hash };
  fs.appendFileSync(AUDIT_LOG_PATH, JSON.stringify(full) + "\n", { mode: 0o600 });
  return full;
}

function verifyAuditChain() {
  const entries = readAuditEntries();
  let prevHash = "GENESIS";
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const { hash, ...body } = entry;
    if (body.prevHash !== prevHash) {
      return { valid: false, checked: i + 1, brokenAtSeq: entry.seq, total: entries.length };
    }
    const recomputed = crypto
      .createHash("sha256")
      .update(JSON.stringify(body))
      .digest("hex");
    if (recomputed !== hash) {
      return { valid: false, checked: i + 1, brokenAtSeq: entry.seq, total: entries.length };
    }
    prevHash = hash;
  }
  return { valid: true, checked: entries.length, brokenAtSeq: null, total: entries.length };
}

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_SECRET_SOURCE,
  hashPassword,
  verifyPassword,
  signSession,
  verifySession,
  revokeSession,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  securityHeaders,
  createRateLimiter,
  neutralizeCsvCell,
  scanCsvForPii,
  parseCsvSafe,
  appendAudit,
  readAuditEntries,
  verifyAuditChain,
};
