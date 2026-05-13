import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from "react-router-dom";

// ── Shared helpers ────────────────────────────────────────────────────────────
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function logActivity(action, status, target = "") {
  const logs = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
  logs.push({ timestamp: new Date().toISOString(), action, status, target });
  localStorage.setItem("apex_activity_logs", JSON.stringify(logs.slice(-200)));
}

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function saveJSON(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

// ── Auth Screen ───────────────────────────────────────────────────────────────
function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("loading");
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    if (!window.__apexRuntime) window.__apexRuntime = {};
    try {
      const sess = JSON.parse(localStorage.getItem("apex_session") || "null");
      if (sess && sess.expires > Date.now() && localStorage.getItem("apex_owner")) {
        onAuthenticated(); return;
      } else if (sess) localStorage.removeItem("apex_session");
    } catch {}
    setMode(localStorage.getItem("apex_owner") ? "login" : "setup");
  }, []);

  async function handleSetup(e) {
    e.preventDefault(); setError("");
    if (!form.username.trim()) { setError("Username is required."); return; }
    if (form.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (form.password !== form.confirm) { setError("Passwords don't match."); return; }
    setBusy(true);
    try {
      const hash = await hashPassword(form.password);
      saveJSON("apex_owner", { username: form.username.trim(), email: form.email.trim(), passwordHash: hash, createdAt: new Date().toISOString() });
      saveJSON("apex_session", { userId: form.username.trim(), expires: Date.now() + 7 * 86400000 });
      logActivity("Owner account created", "success", form.username);
      onAuthenticated();
    } catch (ex) { setError(ex.message); }
    setBusy(false);
  }

  async function handleLogin(e) {
    e.preventDefault(); setError("");
    if (!form.username.trim() || !form.password) { setError("Enter username and password."); return; }
    setBusy(true);
    try {
      const owner = loadJSON("apex_owner", {});
      const hash = await hashPassword(form.password);
      if ((form.username.trim() !== owner.username && form.username.trim() !== owner.email) || hash !== owner.passwordHash) {
        setError("Invalid credentials."); logActivity("Login failed", "error", form.username); setBusy(false); return;
      }
      saveJSON("apex_session", { userId: owner.username, expires: Date.now() + 7 * 86400000 });
      logActivity("Login", "success", owner.username);
      onAuthenticated();
    } catch (ex) { setError(ex.message); }
    setBusy(false);
  }

  if (mode === "loading") return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#030712" }}>
      <div className="flex gap-1.5">{[0,1,2].map(i => <div key={i} style={{ animationDelay: `${i*0.15}s` }} className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" />)}</div>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "radial-gradient(ellipse at 20% 50%, rgba(120,40,200,0.1) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(30,80,200,0.07) 0%, transparent 50%), #030712" }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl font-bold text-white shadow-lg" style={{ background: "linear-gradient(135deg,#9333ea,#3b82f6)" }}>⚡</div>
            <span className="text-white font-bold text-xl tracking-tight">ApexControl AI</span>
          </div>
          <p className="text-gray-500 text-sm">{mode === "setup" ? "Create your private owner account" : "Sign in to your workspace"}</p>
        </div>

        <div className="rounded-2xl border border-gray-800 p-6 shadow-2xl" style={{ background: "rgba(17,24,39,0.85)", backdropFilter: "blur(24px)" }}>
          <h2 className="text-white font-semibold mb-5">{mode === "setup" ? "Initial Setup" : "Owner Login"}</h2>
          <form onSubmit={mode === "setup" ? handleSetup : handleLogin} className="space-y-3">
            <div>
              <label className="text-xs text-gray-500 block mb-1.5">Username{mode === "login" ? " or Email" : ""}</label>
              <input type="text" placeholder={mode === "login" ? "Username or email" : "Choose a username"} value={form.username}
                onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                className="w-full rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none border transition-colors"
                style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.5)" }} />
            </div>
            {mode === "setup" && (
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Email <span className="text-gray-700">(optional)</span></label>
                <input type="email" placeholder="your@email.com" value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none border"
                  style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.5)" }} />
              </div>
            )}
            <div>
              <label className="text-xs text-gray-500 block mb-1.5">Password</label>
              <div className="relative">
                <input type={showPw ? "text" : "password"} placeholder={mode === "setup" ? "Min. 6 characters" : "Your password"} value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full rounded-xl px-4 py-3 pr-16 text-sm text-white placeholder-gray-600 focus:outline-none border"
                  style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.5)" }} />
                <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">{showPw ? "Hide" : "Show"}</button>
              </div>
            </div>
            {mode === "setup" && (
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Confirm Password</label>
                <input type="password" placeholder="Repeat password" value={form.confirm}
                  onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))}
                  className="w-full rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none border"
                  style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.5)" }} />
              </div>
            )}
            {error && <div className="rounded-xl px-4 py-3 text-xs text-red-400 border" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.2)" }}>{error}</div>}
            <button type="submit" disabled={busy}
              className="w-full py-3 rounded-xl text-white text-sm font-semibold transition-all mt-1 disabled:opacity-50"
              style={{ background: "linear-gradient(135deg,#9333ea,#3b82f6)" }}>
              {busy ? "…" : mode === "setup" ? "Create Account & Enter" : "Sign In"}
            </button>
          </form>
          {mode === "setup" && (
            <div className="mt-4 rounded-xl p-3 text-xs text-gray-500 border" style={{ background: "rgba(31,41,55,0.4)", borderColor: "rgba(55,65,81,0.3)" }}>
              🔒 Password hashed with SHA-256. Never sent to any server.
            </div>
          )}
        </div>
        <p className="text-center text-gray-700 text-xs mt-4">ApexControl AI · Private Local-First DevOps OS</p>
      </div>
    </div>
  );
}

// ── Sidebar Nav ───────────────────────────────────────────────────────────────
const NAV = [
  { path: "/", label: "Overview", icon: "◉" },
  { path: "/github", label: "GitHub Manager", icon: "🐙" },
  { path: "/vercel", label: "Vercel Manager", icon: "▲" },
  { path: "/ai", label: "AI Command Center", icon: "🤖" },
  { path: "/integrations", label: "Integrations", icon: "🔌" },
  { path: "/logs", label: "Activity Logs", icon: "📋" },
  { path: "/settings", label: "Settings", icon: "⚙️" },
];

function AppShell({ children, onLogout }) {
  const location = useLocation();
  const [open, setOpen] = useState(true);
  const [owner] = useState(() => loadJSON("apex_owner", {}));
  const [gh, setGh] = useState(false);
  const [vc, setVc] = useState(false);

  useEffect(() => {
    const t = setInterval(() => {
      setGh(!!window.__apexRuntime?.github?.connected);
      setVc(!!window.__apexRuntime?.vercel?.connected);
    }, 2000);
    return () => clearInterval(t);
  }, []);

  function logout() {
    localStorage.removeItem("apex_session");
    if (window.__apexRuntime) window.__apexRuntime = {};
    onLogout();
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "#030712" }}>
      {/* Sidebar */}
      <div className={`flex-shrink-0 flex flex-col border-r transition-all duration-200 ${open ? "w-56" : "w-14"}`} style={{ borderColor: "rgba(31,41,55,0.6)", background: "rgba(17,24,39,0.4)" }}>
        <div className="flex items-center gap-3 px-4 py-4 border-b" style={{ borderColor: "rgba(31,41,55,0.4)" }}>
          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ background: "linear-gradient(135deg,#9333ea,#3b82f6)" }}>⚡</div>
          {open && <span className="text-white font-bold text-sm tracking-tight">ApexControl</span>}
        </div>

        <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto">
          {NAV.map(item => {
            const active = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path}
                className="flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-all"
                style={{ color: active ? "#fff" : "#6b7280", background: active ? "rgba(255,255,255,0.07)" : "transparent" }}
                onMouseEnter={e => { if (!active) e.currentTarget.style.color = "#d1d5db"; }}
                onMouseLeave={e => { if (!active) e.currentTarget.style.color = "#6b7280"; }}>
                <span className="text-base flex-shrink-0 w-5 text-center">{item.icon}</span>
                {open && <span className="truncate">{item.label}</span>}
                {active && open && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-purple-400" />}
              </Link>
            );
          })}
        </nav>

        {open && (
          <div className="px-4 py-2.5 border-t space-y-1.5" style={{ borderColor: "rgba(31,41,55,0.4)" }}>
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${gh ? "bg-green-400" : "bg-gray-700"}`} />
              <span className="text-xs text-gray-600">GitHub{gh ? " ✓" : ""}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${vc ? "bg-green-400" : "bg-gray-700"}`} />
              <span className="text-xs text-gray-600">Vercel{vc ? " ✓" : ""}</span>
            </div>
          </div>
        )}

        <div className="px-2 py-3 border-t" style={{ borderColor: "rgba(31,41,55,0.4)" }}>
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer group" onClick={logout}
            style={{ transition: "background 0.15s" }}
            onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.04)"}
            onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
              style={{ background: "linear-gradient(135deg,#9333ea,#3b82f6)" }}>
              {(owner.username || "?")[0]?.toUpperCase()}
            </div>
            {open && <>
              <span className="text-xs text-gray-400 truncate flex-1">{owner.username}</span>
              <span className="text-gray-600 text-xs group-hover:text-gray-400">↩</span>
            </>}
          </div>
        </div>
      </div>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-b" style={{ borderColor: "rgba(31,41,55,0.4)", background: "rgba(17,24,39,0.2)" }}>
          <button onClick={() => setOpen(v => !v)} className="text-gray-600 hover:text-gray-400 text-sm transition-colors">{open ? "◀" : "▶"}</button>
          <div className="flex items-center gap-3">
            <span className={`text-xs ${gh ? "text-green-500" : "text-gray-700"}`}>GH {gh ? "●" : "○"}</span>
            <span className={`text-xs ${vc ? "text-green-500" : "text-gray-700"}`}>VC {vc ? "●" : "○"}</span>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.3)" }}>
              <div className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
              <span className="text-xs text-gray-400">Local Mode</span>
            </div>
          </div>
        </div>
        <main className="flex-1 overflow-y-auto px-6 py-6">{children}</main>
      </div>
    </div>
  );
}

// ── Overview Page ─────────────────────────────────────────────────────────────
function OverviewPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ repos: 0, deployments: 0, stale: 0, failed: 0 });
  const [gh, setGh] = useState(false);
  const [vc, setVc] = useState(false);
  const [logs, setLogs] = useState([]);
  const [recs, setRecs] = useState([]);

  useEffect(() => {
    const g = window.__apexRuntime?.github;
    const v = window.__apexRuntime?.vercel;
    setGh(!!g?.connected); setVc(!!v?.connected);
    setLogs(loadJSON("apex_activity_logs", []).slice(-5).reverse());
    setRecs(loadJSON("apex_ai_memory", {}).recommendations || []);
    if (g?.repos) setStats(s => ({ ...s, repos: g.repos.length, stale: g.repos.filter(r => Date.now() - new Date(r.updated_at) > 90 * 86400000).length }));
    if (v?.deployments) setStats(s => ({ ...s, deployments: v.deployments.length, failed: v.deployments.filter(d => d.state === "ERROR").length }));
  }, []);

  const cards = [
    { label: "Repositories", value: stats.repos, icon: "🗂️", border: "#3b82f6" },
    { label: "Deployments", value: stats.deployments, icon: "🚀", border: "#9333ea" },
    { label: "Stale Repos", value: stats.stale, icon: "🕸️", border: "#eab308" },
    { label: "Failed Deploys", value: stats.failed, icon: "⚠️", border: "#ef4444" },
  ];

  const statusBox = (connected, label, path) => (
    <div className="rounded-xl border p-4 flex items-center gap-3" style={{ borderColor: connected ? "rgba(34,197,94,0.3)" : "rgba(55,65,81,0.4)", background: connected ? "rgba(34,197,94,0.05)" : "rgba(31,41,55,0.3)" }}>
      <div className={`w-3 h-3 rounded-full animate-pulse ${connected ? "bg-green-400" : "bg-gray-600"}`} style={{ boxShadow: connected ? "0 0 8px rgba(74,222,128,0.5)" : "none" }} />
      <div className="flex-1">
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="text-xs" style={{ color: connected ? "#4ade80" : "#6b7280" }}>{connected ? "Connected this session" : "Not connected"}</p>
      </div>
      {!connected && <button onClick={() => navigate("/integrations")} className="text-xs px-3 py-1.5 rounded-lg text-white transition-all" style={{ background: "rgba(255,255,255,0.1)" }}>Connect</button>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-white">Overview</h1><p className="text-gray-400 text-sm mt-1">Infrastructure health at a glance</p></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{statusBox(gh, "GitHub", "/integrations")}{statusBox(vc, "Vercel", "/integrations")}</div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(c => (
          <div key={c.label} className="rounded-xl border p-4" style={{ borderColor: `${c.border}40`, background: `${c.border}12` }}>
            <div className="text-2xl mb-2">{c.icon}</div>
            <div className="text-3xl font-bold text-white">{c.value}</div>
            <div className="text-xs text-gray-400 mt-1">{c.label}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border p-5" style={{ borderColor: "rgba(55,65,81,0.4)", background: "rgba(17,24,39,0.5)" }}>
          <div className="flex items-center gap-2 mb-4"><span className="text-lg">🤖</span><h2 className="text-sm font-semibold text-white">AI Recommendations</h2></div>
          {recs.length === 0 ? (
            <div className="text-center py-6"><p className="text-gray-500 text-sm">No recommendations yet.</p><button onClick={() => navigate("/ai")} className="mt-3 text-xs text-purple-400 hover:text-purple-300">Ask AI to analyse your infra →</button></div>
          ) : <ul className="space-y-2">{recs.slice(-5).map((r, i) => <li key={i} className="flex items-start gap-2 text-sm text-gray-300"><span className="text-purple-400 mt-0.5">•</span>{r}</li>)}</ul>}
        </div>
        <div className="rounded-xl border p-5" style={{ borderColor: "rgba(55,65,81,0.4)", background: "rgba(17,24,39,0.5)" }}>
          <div className="flex items-center gap-2 mb-4"><span className="text-lg">📋</span><h2 className="text-sm font-semibold text-white">Recent Activity</h2></div>
          {logs.length === 0 ? <p className="text-gray-500 text-sm text-center py-6">No activity yet.</p> : (
            <ul className="space-y-2">{logs.map((l, i) => (
              <li key={i} className="flex items-center gap-3 text-xs">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${l.status === "success" ? "bg-green-400" : l.status === "error" ? "bg-red-400" : "bg-yellow-400"}`} />
                <span className="text-gray-300 flex-1 truncate">{l.action}</span>
                <span className="text-gray-600">{new Date(l.timestamp).toLocaleTimeString()}</span>
              </li>
            ))}</ul>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Integrations Page ─────────────────────────────────────────────────────────
function IntegrationsPage() {
  const [ghForm, setGhForm] = useState({ username: "", token: "" });
  const [vcForm, setVcForm] = useState({ email: "", token: "" });
  const [ghS, setGhS] = useState({ connected: false, loading: false, error: "", user: null });
  const [vcS, setVcS] = useState({ connected: false, loading: false, error: "", user: null });
  const [showGhTok, setShowGhTok] = useState(false);
  const [showVcTok, setShowVcTok] = useState(false);

  useEffect(() => {
    if (!window.__apexRuntime) window.__apexRuntime = {};
    const gh = window.__apexRuntime.github;
    const vc = window.__apexRuntime.vercel;
    if (gh?.connected) setGhS(s => ({ ...s, connected: true, user: gh.user }));
    if (vc?.connected) setVcS(s => ({ ...s, connected: true, user: vc.user }));
  }, []);

  async function connectGH() {
    if (!ghForm.username || !ghForm.token) return;
    setGhS(s => ({ ...s, loading: true, error: "" }));
    try {
      const res = await fetch("https://api.github.com/user", { headers: { Authorization: `token ${ghForm.token}`, "User-Agent": "ApexControl" } });
      if (!res.ok) throw new Error("Invalid credentials");
      const user = await res.json();
      window.__apexRuntime.github = { connected: true, token: ghForm.token, username: ghForm.username, user, repos: [] };
      setGhS({ connected: true, loading: false, error: "", user });
      setGhForm({ username: "", token: "" });
      logActivity("GitHub Connected", "success", ghForm.username);
    } catch (e) { setGhS(s => ({ ...s, loading: false, error: e.message })); }
  }

  function disconnectGH() {
    window.__apexRuntime.github = null;
    setGhS({ connected: false, loading: false, error: "", user: null });
    logActivity("GitHub Disconnected", "info");
  }

  async function connectVC() {
    if (!vcForm.token) return;
    setVcS(s => ({ ...s, loading: true, error: "" }));
    try {
      const res = await fetch("https://api.vercel.com/v2/user", { headers: { Authorization: `Bearer ${vcForm.token}` } });
      if (!res.ok) throw new Error("Invalid Vercel token");
      const { user } = await res.json();
      window.__apexRuntime.vercel = { connected: true, token: vcForm.token, email: vcForm.email, user, deployments: [], projects: [] };
      setVcS({ connected: true, loading: false, error: "", user });
      setVcForm({ email: "", token: "" });
      logActivity("Vercel Connected", "success", vcForm.email);
    } catch (e) { setVcS(s => ({ ...s, loading: false, error: e.message })); }
  }

  function disconnectVC() {
    window.__apexRuntime.vercel = null;
    setVcS({ connected: false, loading: false, error: "", user: null });
    logActivity("Vercel Disconnected", "info");
  }

  const card = (title, icon, status, connectedContent, formContent) => (
    <div className="rounded-xl border p-5 space-y-4" style={{ borderColor: "rgba(55,65,81,0.4)", background: "rgba(17,24,39,0.6)" }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl border" style={{ background: "rgba(31,41,55,0.8)", borderColor: "rgba(55,65,81,0.5)" }}>{icon}</div>
          <div><h2 className="text-white font-semibold">{title}</h2><p className="text-xs text-gray-500">Session only — cleared on refresh</p></div>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
          style={{ background: status ? "rgba(34,197,94,0.1)" : "rgba(31,41,55,0.6)", borderColor: status ? "rgba(34,197,94,0.2)" : "rgba(55,65,81,0.4)", color: status ? "#4ade80" : "#6b7280" }}>
          <div className={`w-1.5 h-1.5 rounded-full ${status ? "bg-green-400" : "bg-gray-600"}`} />
          {status ? "Connected" : "Disconnected"}
        </div>
      </div>
      {status ? connectedContent : formContent}
    </div>
  );

  const inputCls = "w-full rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none border";
  const inputStyle = { background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.4)" };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-white">Integrations</h1><p className="text-gray-400 text-sm mt-1">Credentials stored in runtime memory only — never persisted to disk.</p></div>
      <div className="rounded-xl border p-4 flex items-start gap-3" style={{ borderColor: "rgba(234,179,8,0.2)", background: "rgba(234,179,8,0.05)" }}>
        <span className="text-yellow-400 text-lg flex-shrink-0">🔒</span>
        <div><p className="text-yellow-300 text-sm font-semibold">Security Notice</p><p className="text-xs mt-0.5" style={{ color: "rgba(254,240,138,0.6)" }}>Tokens live only in <code className="bg-gray-800 px-1 rounded">window.__apexRuntime</code>. They are never written to localStorage or any server. Page refresh clears them automatically.</p></div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {card("GitHub", "🐙", ghS.connected,
          <div className="space-y-3">
            <div className="rounded-lg p-3 flex items-center gap-3 border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.3)" }}>
              {ghS.user?.avatar_url && <img src={ghS.user.avatar_url} alt="" className="w-8 h-8 rounded-full" />}
              <div><p className="text-white text-sm font-medium">{ghS.user?.name || ghS.user?.login}</p><p className="text-gray-500 text-xs">@{ghS.user?.login}</p></div>
            </div>
            <button onClick={disconnectGH} className="w-full py-2.5 rounded-lg text-red-400 text-sm border transition-all" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.3)" }}>Disconnect GitHub</button>
          </div>,
          <div className="space-y-3">
            <input type="text" placeholder="GitHub Username" value={ghForm.username} onChange={e => setGhForm(f => ({ ...f, username: e.target.value }))} className={inputCls} style={inputStyle} />
            <div className="relative">
              <input type={showGhTok ? "text" : "password"} placeholder="Personal Access Token (repo scope)" value={ghForm.token} onChange={e => setGhForm(f => ({ ...f, token: e.target.value }))} className={inputCls + " pr-16"} style={inputStyle} />
              <button onClick={() => setShowGhTok(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs">{showGhTok ? "Hide" : "Show"}</button>
            </div>
            {ghS.error && <p className="text-red-400 text-xs">{ghS.error}</p>}
            <button onClick={connectGH} disabled={ghS.loading || !ghForm.username || !ghForm.token} className="w-full py-2.5 rounded-lg text-white text-sm font-medium transition-all disabled:opacity-40" style={{ background: "#2563eb" }}>{ghS.loading ? "Connecting…" : "Connect GitHub"}</button>
          </div>
        )}
        {card("Vercel", "▲", vcS.connected,
          <div className="space-y-3">
            <div className="rounded-lg p-3 border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.3)" }}>
              <p className="text-white text-sm font-medium">{vcS.user?.name || vcS.user?.username}</p>
              <p className="text-gray-500 text-xs">{vcS.user?.email}</p>
            </div>
            <button onClick={disconnectVC} className="w-full py-2.5 rounded-lg text-red-400 text-sm border transition-all" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.3)" }}>Disconnect Vercel</button>
          </div>,
          <div className="space-y-3">
            <input type="email" placeholder="Vercel Email (optional)" value={vcForm.email} onChange={e => setVcForm(f => ({ ...f, email: e.target.value }))} className={inputCls} style={inputStyle} />
            <div className="relative">
              <input type={showVcTok ? "text" : "password"} placeholder="Vercel API Token" value={vcForm.token} onChange={e => setVcForm(f => ({ ...f, token: e.target.value }))} className={inputCls + " pr-16"} style={inputStyle} />
              <button onClick={() => setShowVcTok(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs">{showVcTok ? "Hide" : "Show"}</button>
            </div>
            {vcS.error && <p className="text-red-400 text-xs">{vcS.error}</p>}
            <button onClick={connectVC} disabled={vcS.loading || !vcForm.token} className="w-full py-2.5 rounded-lg text-white text-sm font-medium border transition-all disabled:opacity-40" style={{ background: "#000", borderColor: "#4b5563" }}>{vcS.loading ? "Connecting…" : "Connect Vercel"}</button>
            <p className="text-xs text-center text-gray-600">Create token at vercel.com/account/tokens</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── GitHub Manager ────────────────────────────────────────────────────────────
function GitHubPage() {
  const navigate = useNavigate();
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [branches, setBranches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const connected = !!window.__apexRuntime?.github?.connected;

  useEffect(() => {
    const gh = window.__apexRuntime?.github;
    if (gh?.repos?.length) setRepos(gh.repos);
  }, []);

  async function fetchRepos() {
    const gh = window.__apexRuntime?.github;
    if (!gh?.token) return;
    setLoading(true);
    try {
      let page = 1, all = [];
      while (true) {
        const res = await fetch(`https://api.github.com/user/repos?per_page=100&page=${page}`, { headers: { Authorization: `token ${gh.token}`, "User-Agent": "ApexControl" } });
        const data = await res.json();
        if (!Array.isArray(data) || !data.length) break;
        all = [...all, ...data];
        if (data.length < 100) break;
        page++;
      }
      setRepos(all);
      window.__apexRuntime.github.repos = all;
      logActivity("Fetched repos", "success", `${all.length} repos`);
    } catch (e) { logActivity("Fetch repos failed", "error", e.message); }
    setLoading(false);
  }

  async function fetchBranches(repo) {
    const gh = window.__apexRuntime?.github;
    if (!gh?.token) return;
    setLoadingBranches(true); setBranches([]);
    try {
      const res = await fetch(`https://api.github.com/repos/${repo.full_name}/branches?per_page=100`, { headers: { Authorization: `token ${gh.token}`, "User-Agent": "ApexControl" } });
      const data = await res.json();
      setBranches(Array.isArray(data) ? data : []);
    } catch {}
    setLoadingBranches(false);
  }

  const stale = r => Date.now() - new Date(r.updated_at) > 90 * 86400000;
  const filtered = repos.filter(r => {
    const m = r.name.toLowerCase().includes(search.toLowerCase());
    if (filter === "stale") return m && stale(r);
    if (filter === "public") return m && !r.private;
    if (filter === "private") return m && r.private;
    return m;
  });

  if (!connected) return (
    <div className="flex flex-col items-center justify-center py-24 space-y-4">
      <div className="text-5xl">🐙</div>
      <h2 className="text-white font-semibold">GitHub Not Connected</h2>
      <p className="text-gray-500 text-sm">Connect your GitHub account to manage repositories.</p>
      <button onClick={() => navigate("/integrations")} className="px-5 py-2.5 text-white text-sm font-medium rounded-lg" style={{ background: "#2563eb" }}>Go to Integrations</button>
    </div>
  );

  return (
    <div className="flex gap-6 h-full">
      <div className="flex-1 space-y-4 min-w-0">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-white">GitHub Manager</h1><p className="text-gray-400 text-sm mt-0.5">{repos.length} repositories</p></div>
          <button onClick={fetchRepos} disabled={loading} className="px-4 py-2 text-white text-sm rounded-lg border transition-all disabled:opacity-50" style={{ background: "rgba(31,41,55,0.8)", borderColor: "rgba(55,65,81,0.5)" }}>{loading ? "Loading…" : "⟳ Refresh"}</button>
        </div>
        <div className="flex gap-3">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…" className="flex-1 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.4)" }} />
          <select value={filter} onChange={e => setFilter(e.target.value)} className="rounded-lg px-3 py-2 text-sm text-white focus:outline-none border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.4)" }}>
            <option value="all">All</option><option value="public">Public</option><option value="private">Private</option><option value="stale">Stale</option>
          </select>
        </div>
        {repos.length === 0 && !loading && (
          <div className="text-center py-16"><p className="text-gray-500 text-sm mb-3">No repositories loaded yet.</p><button onClick={fetchRepos} className="px-4 py-2 text-white text-sm rounded-lg" style={{ background: "#2563eb" }}>Fetch Repositories</button></div>
        )}
        <div className="space-y-2">
          {filtered.map(r => (
            <div key={r.id} onClick={() => { setSelected(r); fetchBranches(r); }} className="cursor-pointer rounded-xl border p-4 transition-all" style={{ borderColor: selected?.id === r.id ? "rgba(99,102,241,0.5)" : "rgba(55,65,81,0.4)", background: selected?.id === r.id ? "rgba(99,102,241,0.05)" : "rgba(17,24,39,0.5)" }}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-white font-medium text-sm">{r.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full border" style={{ borderColor: r.private ? "rgba(234,179,8,0.3)" : "rgba(59,130,246,0.3)", color: r.private ? "#fbbf24" : "#60a5fa", background: r.private ? "rgba(234,179,8,0.1)" : "rgba(59,130,246,0.1)" }}>{r.private ? "Private" : "Public"}</span>
                    {stale(r) && <span className="text-xs px-2 py-0.5 rounded-full border" style={{ borderColor: "rgba(249,115,22,0.3)", color: "#fb923c", background: "rgba(249,115,22,0.1)" }}>Stale</span>}
                  </div>
                  {r.description && <p className="text-gray-500 text-xs mt-1 truncate">{r.description}</p>}
                </div>
                <div className="flex-shrink-0 text-right"><p className="text-xs text-gray-600">{new Date(r.updated_at).toLocaleDateString()}</p><p className="text-xs text-gray-600 mt-0.5">⭐ {r.stargazers_count}</p></div>
              </div>
              <div className="flex gap-4 mt-2">{r.language && <span className="text-xs text-gray-500">● {r.language}</span>}<span className="text-xs text-gray-600">🍴 {r.forks_count}</span></div>
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <div className="w-72 flex-shrink-0">
          <div className="rounded-xl border p-5 space-y-4 sticky top-0" style={{ borderColor: "rgba(55,65,81,0.4)", background: "rgba(17,24,39,0.6)" }}>
            <div className="flex items-start justify-between"><h3 className="text-white font-semibold text-sm">{selected.name}</h3><button onClick={() => setSelected(null)} className="text-gray-600 hover:text-gray-400 text-xs">✕</button></div>
            <div className="space-y-2 text-xs">
              {[["Visibility", selected.private ? "Private" : "Public"], ["Default Branch", selected.default_branch], ["Language", selected.language || "—"], ["Stars", selected.stargazers_count], ["Open Issues", selected.open_issues_count], ["Updated", new Date(selected.updated_at).toLocaleDateString()]].map(([k, v]) => (
                <div key={k} className="flex justify-between"><span className="text-gray-500">{k}</span><span className="text-white">{v}</span></div>
              ))}
              {stale(selected) && <div className="rounded-lg p-2 text-xs text-orange-400 border" style={{ background: "rgba(249,115,22,0.1)", borderColor: "rgba(249,115,22,0.2)" }}>⚠️ Stale — no updates in 90+ days</div>}
            </div>
            <a href={selected.html_url} target="_blank" rel="noreferrer" className="block w-full text-center py-2 rounded-lg text-white text-xs border transition-all" style={{ background: "rgba(31,41,55,0.8)", borderColor: "rgba(55,65,81,0.5)" }}>Open on GitHub ↗</a>
            <div>
              <p className="text-xs text-gray-500 mb-2">Branches ({branches.length})</p>
              {loadingBranches ? <div className="space-y-1">{[1,2,3].map(i => <div key={i} className="h-6 rounded animate-pulse" style={{ background: "rgba(31,41,55,0.8)" }} />)}</div> : (
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {branches.map(b => (
                    <div key={b.name} className="flex items-center justify-between px-2 py-1.5 rounded text-xs" style={{ background: "rgba(31,41,55,0.6)" }}>
                      <span className="text-gray-300 truncate">{b.name}</span>
                      {b.name === selected.default_branch && <span className="text-blue-400 ml-2 flex-shrink-0">default</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Vercel Manager ────────────────────────────────────────────────────────────
function VercelPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("projects");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [logs, setLogs] = useState("");
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [toast, setToast] = useState(null);
  const connected = !!window.__apexRuntime?.vercel?.connected;

  useEffect(() => {
    const vc = window.__apexRuntime?.vercel;
    if (vc?.projects?.length) setProjects(vc.projects);
    if (vc?.deployments?.length) setDeployments(vc.deployments);
  }, []);

  function showToast(msg, type = "success") { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); }

  const ST = { READY: "#4ade80", ERROR: "#f87171", BUILDING: "#facc15", CANCELED: "#6b7280", QUEUED: "#60a5fa" };
  const STB = { READY: "rgba(74,222,128,0.2)", ERROR: "rgba(248,113,113,0.2)", BUILDING: "rgba(250,204,21,0.2)", CANCELED: "rgba(107,114,128,0.2)", QUEUED: "rgba(96,165,250,0.2)" };

  async function fetchProjects() {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    setLoading(true);
    try {
      const res = await fetch("https://api.vercel.com/v9/projects?limit=100", { headers: { Authorization: `Bearer ${vc.token}` } });
      const data = await res.json();
      const list = data.projects || [];
      setProjects(list); window.__apexRuntime.vercel.projects = list;
      logActivity("Fetched Vercel projects", "success", `${list.length} projects`);
    } catch (e) { logActivity("Fetch projects failed", "error", e.message); }
    setLoading(false);
  }

  async function fetchDeployments() {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    setLoading(true);
    try {
      const res = await fetch("https://api.vercel.com/v6/deployments?limit=100", { headers: { Authorization: `Bearer ${vc.token}` } });
      const data = await res.json();
      const list = data.deployments || [];
      setDeployments(list); window.__apexRuntime.vercel.deployments = list;
      logActivity("Fetched deployments", "success", `${list.length}`);
    } catch (e) { logActivity("Fetch deployments failed", "error", e.message); }
    setLoading(false);
  }

  async function fetchLogs(d) {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    setLoadingLogs(true); setLogs("");
    try {
      const res = await fetch(`https://api.vercel.com/v2/deployments/${d.uid}/events`, { headers: { Authorization: `Bearer ${vc.token}` } });
      const text = await res.text();
      const lines = text.split("\n").filter(Boolean).map(l => { try { return JSON.parse(l)?.text || l; } catch { return l; } });
      setLogs(lines.join("\n"));
    } catch (e) { setLogs("Failed to fetch logs: " + e.message); }
    setLoadingLogs(false);
  }

  async function deleteDeployment(d) {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    try {
      await fetch(`https://api.vercel.com/v13/deployments/${d.uid}`, { method: "DELETE", headers: { Authorization: `Bearer ${vc.token}` } });
      setDeployments(x => x.filter(i => i.uid !== d.uid)); setSelected(null);
      logActivity("Deleted deployment", "success", d.url); showToast("Deployment deleted");
    } catch (e) { logActivity("Delete failed", "error", e.message); showToast("Delete failed: " + e.message, "error"); }
    setConfirmModal(null);
  }

  const isPreview = d => d.target !== "production";
  const filtDeps = deployments.filter(d => {
    const m = (d.name || d.url || "").toLowerCase().includes(search.toLowerCase());
    if (filter === "failed") return m && d.state === "ERROR";
    if (filter === "preview") return m && isPreview(d);
    if (filter === "production") return m && !isPreview(d);
    return m;
  });
  const filtProj = projects.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  if (!connected) return (
    <div className="flex flex-col items-center justify-center py-24 space-y-4">
      <div className="text-5xl">▲</div>
      <h2 className="text-white font-semibold">Vercel Not Connected</h2>
      <p className="text-gray-500 text-sm">Connect your Vercel account to manage deployments.</p>
      <button onClick={() => navigate("/integrations")} className="px-5 py-2.5 text-black text-sm font-medium rounded-lg" style={{ background: "#fff" }}>Go to Integrations</button>
    </div>
  );

  return (
    <div className="space-y-4">
      {toast && <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-xl border`} style={{ background: toast.type === "error" ? "rgba(127,29,29,0.9)" : "rgba(20,83,45,0.9)", borderColor: toast.type === "error" ? "rgba(239,68,68,0.3)" : "rgba(34,197,94,0.3)", color: toast.type === "error" ? "#fca5a5" : "#86efac" }}>{toast.msg}</div>}
      {confirmModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }}>
          <div className="rounded-2xl border p-6 max-w-sm w-full space-y-4" style={{ background: "#111827", borderColor: "rgba(55,65,81,0.5)" }}>
            <h3 className="text-white font-semibold">{confirmModal.title}</h3>
            <p className="text-gray-400 text-sm">{confirmModal.message}</p>
            <div className="rounded-lg p-3 text-xs text-red-400 border" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.2)" }}>⚠️ This cannot be undone.</div>
            <div className="flex gap-3">
              <button onClick={() => setConfirmModal(null)} className="flex-1 py-2.5 rounded-lg text-white text-sm" style={{ background: "rgba(31,41,55,0.8)" }}>Cancel</button>
              <button onClick={confirmModal.onConfirm} className="flex-1 py-2.5 rounded-lg text-white text-sm font-medium" style={{ background: "#dc2626" }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Vercel Manager</h1><p className="text-gray-400 text-sm mt-0.5">{projects.length} projects · {deployments.length} deployments</p></div>
        <button onClick={tab === "projects" ? fetchProjects : fetchDeployments} disabled={loading} className="px-4 py-2 text-white text-sm rounded-lg border disabled:opacity-50" style={{ background: "rgba(31,41,55,0.8)", borderColor: "rgba(55,65,81,0.5)" }}>{loading ? "Loading…" : "⟳ Refresh"}</button>
      </div>
      <div className="flex gap-1 p-1 rounded-xl w-fit border" style={{ background: "rgba(17,24,39,0.6)", borderColor: "rgba(55,65,81,0.4)" }}>
        {["projects", "deployments"].map(t => (
          <button key={t} onClick={() => { setTab(t); setSelected(null); setSearch(""); setFilter("all"); }} className="px-4 py-1.5 rounded-lg text-sm capitalize transition-all" style={{ background: tab === t ? "rgba(255,255,255,0.1)" : "transparent", color: tab === t ? "#fff" : "#6b7280" }}>{t}</button>
        ))}
      </div>
      <div className="flex gap-3">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${tab}…`} className="flex-1 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.4)" }} />
        {tab === "deployments" && (
          <select value={filter} onChange={e => setFilter(e.target.value)} className="rounded-lg px-3 py-2 text-sm text-white focus:outline-none border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.4)" }}>
            <option value="all">All</option><option value="failed">Failed</option><option value="preview">Preview</option><option value="production">Production</option>
          </select>
        )}
      </div>
      <div className="flex gap-6">
        <div className="flex-1 space-y-2 min-w-0">
          {tab === "projects" ? (
            filtProj.length === 0 && !loading ? (
              <div className="text-center py-16"><p className="text-gray-500 text-sm mb-3">No projects loaded.</p><button onClick={fetchProjects} className="px-4 py-2 text-black text-sm rounded-lg" style={{ background: "#fff" }}>Fetch Projects</button></div>
            ) : filtProj.map(p => (
              <div key={p.id} onClick={() => setSelected(p)} className="cursor-pointer rounded-xl border p-4 transition-all" style={{ borderColor: selected?.id === p.id ? "rgba(99,102,241,0.5)" : "rgba(55,65,81,0.4)", background: selected?.id === p.id ? "rgba(99,102,241,0.05)" : "rgba(17,24,39,0.5)" }}>
                <div className="flex items-start justify-between">
                  <div><p className="text-white font-medium text-sm">{p.name}</p>{p.framework && <p className="text-gray-500 text-xs mt-0.5">{p.framework}</p>}</div>
                  {p.targets?.production?.readyState && <span className="text-xs px-2 py-0.5 rounded-full border" style={{ color: ST[p.targets.production.readyState] || "#6b7280", background: STB[p.targets.production.readyState] || "rgba(31,41,55,0.6)", borderColor: "transparent" }}>{p.targets.production.readyState}</span>}
                </div>
                <p className="text-gray-600 text-xs mt-2">{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : "—"}</p>
              </div>
            ))
          ) : (
            filtDeps.length === 0 && !loading ? (
              <div className="text-center py-16"><p className="text-gray-500 text-sm mb-3">No deployments loaded.</p><button onClick={fetchDeployments} className="px-4 py-2 text-black text-sm rounded-lg" style={{ background: "#fff" }}>Fetch Deployments</button></div>
            ) : filtDeps.map(d => (
              <div key={d.uid} onClick={() => { setSelected(d); fetchLogs(d); }} className="cursor-pointer rounded-xl border p-4 transition-all" style={{ borderColor: selected?.uid === d.uid ? "rgba(99,102,241,0.5)" : "rgba(55,65,81,0.4)", background: selected?.uid === d.uid ? "rgba(99,102,241,0.05)" : "rgba(17,24,39,0.5)" }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="text-white font-medium text-sm truncate">{d.name}</p><p className="text-gray-500 text-xs mt-0.5 truncate">{d.url}</p></div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="text-xs px-2 py-0.5 rounded-full border" style={{ color: ST[d.state] || "#6b7280", background: STB[d.state] || "rgba(31,41,55,0.6)", borderColor: "transparent" }}>{d.state}</span>
                    {isPreview(d) && <span className="text-xs text-gray-500">preview</span>}
                  </div>
                </div>
                <p className="text-gray-600 text-xs mt-2">{d.createdAt ? new Date(d.createdAt).toLocaleDateString() : "—"}</p>
              </div>
            ))
          )}
        </div>
        {selected && tab === "deployments" && (
          <div className="w-72 flex-shrink-0">
            <div className="rounded-xl border p-5 space-y-4 sticky top-0" style={{ borderColor: "rgba(55,65,81,0.4)", background: "rgba(17,24,39,0.6)" }}>
              <div className="flex items-start justify-between"><h3 className="text-white font-semibold text-sm truncate pr-2">{selected.name}</h3><button onClick={() => setSelected(null)} className="text-gray-600 hover:text-gray-400 text-xs flex-shrink-0">✕</button></div>
              <div className="space-y-2 text-xs">
                {[["Status", <span style={{ color: ST[selected.state] }}>{selected.state}</span>], ["Environment", selected.target || "preview"], ["Created", selected.createdAt ? new Date(selected.createdAt).toLocaleString() : "—"], ["URL", selected.url || "—"]].map(([k, v]) => (
                  <div key={k} className="flex justify-between items-center"><span className="text-gray-500">{k}</span><span className="text-white text-right max-w-[160px] truncate">{v}</span></div>
                ))}
              </div>
              {selected.state === "ERROR" && <div className="rounded-lg p-3 text-xs text-red-300 border" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.2)" }}>⚠️ Deployment failed. Review logs below.</div>}
              <div>
                <p className="text-xs text-gray-500 mb-2">Build Logs</p>
                <div className="rounded-lg p-3 h-36 overflow-y-auto font-mono text-xs text-gray-400 whitespace-pre-wrap" style={{ background: "rgba(0,0,0,0.6)", border: "1px solid rgba(31,41,55,0.8)" }}>
                  {loadingLogs ? <span className="animate-pulse text-gray-600">Fetching…</span> : logs || <span className="text-gray-600">No logs available</span>}
                </div>
              </div>
              <div className="space-y-2">
                {selected.url && <a href={`https://${selected.url}`} target="_blank" rel="noreferrer" className="block w-full text-center py-2 rounded-lg text-black text-xs font-medium" style={{ background: "#fff" }}>View Deployment ↗</a>}
                {isPreview(selected) && <button onClick={() => setConfirmModal({ title: "Delete Preview Deployment", message: `Delete "${selected.url}"?`, onConfirm: () => deleteDeployment(selected) })} className="w-full py-2 rounded-lg text-red-400 text-xs border transition-all" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.3)" }}>Delete Deployment</button>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Activity Logs ─────────────────────────────────────────────────────────────
function ActivityPage() {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => { setLogs(loadJSON("apex_activity_logs", []).reverse()); }, []);

  const ST = { success: { color: "#4ade80", bg: "rgba(74,222,128,0.1)", border: "rgba(74,222,128,0.2)" }, error: { color: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.2)" }, info: { color: "#60a5fa", bg: "rgba(96,165,250,0.1)", border: "rgba(96,165,250,0.2)" }, warning: { color: "#facc15", bg: "rgba(250,204,21,0.1)", border: "rgba(250,204,21,0.2)" } };
  const filtered = logs.filter(l => (filter === "all" || l.status === filter) && (!search || l.action.toLowerCase().includes(search.toLowerCase()) || (l.target || "").toLowerCase().includes(search.toLowerCase())));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Activity Logs</h1><p className="text-gray-400 text-sm mt-0.5">{logs.length} events</p></div>
        <div className="flex gap-2">
          <button onClick={() => setLogs(loadJSON("apex_activity_logs", []).reverse())} className="px-3 py-1.5 text-white text-xs rounded-lg border" style={{ background: "rgba(31,41,55,0.8)", borderColor: "rgba(55,65,81,0.5)" }}>⟳</button>
          {logs.length > 0 && <button onClick={() => { saveJSON("apex_activity_logs", []); setLogs([]); }} className="px-3 py-1.5 text-red-400 text-xs rounded-lg border" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.2)" }}>Clear All</button>}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {["all","success","error","info"].map(k => (
          <div key={k} onClick={() => setFilter(k)} className="cursor-pointer rounded-xl border p-3 transition-all" style={{ borderColor: filter === k ? "rgba(168,85,247,0.4)" : "rgba(55,65,81,0.4)", background: filter === k ? "rgba(168,85,247,0.05)" : "rgba(17,24,39,0.5)" }}>
            <div className="text-2xl font-bold text-white">{k === "all" ? logs.length : logs.filter(l => l.status === k).length}</div>
            <div className="text-xs text-gray-500 capitalize mt-0.5">{k}</div>
          </div>
        ))}
      </div>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…" className="w-full rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none border" style={{ background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.4)" }} />
      <div className="rounded-xl border overflow-hidden" style={{ borderColor: "rgba(55,65,81,0.4)", background: "rgba(17,24,39,0.4)" }}>
        {filtered.length === 0 ? <div className="text-center py-16"><p className="text-gray-500 text-sm">No activity logged yet.</p></div> : (
          <div className="divide-y" style={{ borderColor: "rgba(31,41,55,0.6)" }}>
            <div className="grid grid-cols-12 gap-4 px-4 py-2.5 text-xs text-gray-600 font-medium uppercase tracking-wide">
              <div className="col-span-1">Status</div><div className="col-span-5">Action</div><div className="col-span-4">Target</div><div className="col-span-2 text-right">Time</div>
            </div>
            {filtered.map((l, i) => (
              <div key={i} className="grid grid-cols-12 gap-4 px-4 py-3 text-xs items-center" style={{ borderColor: "rgba(31,41,55,0.6)" }}>
                <div className="col-span-1"><span className="px-2 py-0.5 rounded-full border text-xs" style={{ color: (ST[l.status] || ST.info).color, background: (ST[l.status] || ST.info).bg, borderColor: (ST[l.status] || ST.info).border }}>{l.status}</span></div>
                <div className="col-span-5 text-gray-200 truncate">{l.action}</div>
                <div className="col-span-4 text-gray-500 truncate">{l.target || "—"}</div>
                <div className="col-span-2 text-right text-gray-600">{l.timestamp ? new Date(l.timestamp).toLocaleTimeString() : "—"}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Settings ──────────────────────────────────────────────────────────────────
function SettingsPage() {
  const [owner, setOwner] = useState(() => loadJSON("apex_owner", {}));
  const [settings, setSettings] = useState(() => loadJSON("apex_settings", {}));
  const [newPw, setNewPw] = useState(""); const [confirmPw, setConfirmPw] = useState("");
  const [pwErr, setPwErr] = useState(""); const [editPw, setEditPw] = useState(false);
  const [toast, setToast] = useState(null);

  function showToast(msg, type = "success") { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); }
  function save(patch) { const n = { ...settings, ...patch }; setSettings(n); saveJSON("apex_settings", n); showToast("Saved"); }

  async function changePw() {
    setPwErr("");
    if (newPw.length < 6) { setPwErr("Min 6 characters."); return; }
    if (newPw !== confirmPw) { setPwErr("Don't match."); return; }
    const hash = await hashPassword(newPw);
    const updated = { ...owner, passwordHash: hash };
    setOwner(updated); saveJSON("apex_owner", updated);
    setNewPw(""); setConfirmPw(""); setEditPw(false); showToast("Password updated");
  }

  const S = ({ title, children }) => (
    <div className="rounded-xl border p-5 space-y-4" style={{ borderColor: "rgba(55,65,81,0.4)", background: "rgba(17,24,39,0.6)" }}>
      <h2 className="text-white font-semibold text-sm border-b pb-3" style={{ borderColor: "rgba(55,65,81,0.4)" }}>{title}</h2>
      {children}
    </div>
  );
  const R = ({ label, sub, children }) => (
    <div className="flex items-center justify-between gap-4">
      <div><p className="text-sm text-white">{label}</p>{sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}</div>
      {children}
    </div>
  );
  const inputCls = "w-full rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none border";
  const inputStyle = { background: "rgba(31,41,55,0.6)", borderColor: "rgba(55,65,81,0.5)" };

  return (
    <div className="space-y-5 max-w-2xl">
      {toast && <div className="fixed top-4 right-4 z-50 px-4 py-3 rounded-xl text-sm shadow-xl border" style={{ background: toast.type === "error" ? "rgba(127,29,29,0.9)" : "rgba(20,83,45,0.9)", borderColor: toast.type === "error" ? "rgba(239,68,68,0.3)" : "rgba(34,197,94,0.3)", color: toast.type === "error" ? "#fca5a5" : "#86efac" }}>{toast.msg}</div>}
      <div><h1 className="text-2xl font-bold text-white">Settings</h1><p className="text-gray-400 text-sm mt-0.5">Owner profile, AI, and security</p></div>
      <div className="rounded-xl border p-4 flex items-start gap-3" style={{ borderColor: "rgba(59,130,246,0.2)", background: "rgba(59,130,246,0.05)" }}>
        <span className="text-blue-400 text-lg flex-shrink-0">🔐</span>
        <div><p className="text-blue-300 text-sm font-semibold">Local Mode Enabled</p><p className="text-xs mt-0.5" style={{ color: "rgba(191,219,254,0.6)" }}>External credentials are never stored and must be entered each session. All data is browser-local only.</p></div>
      </div>
      <S title="Owner Profile">
        <R label="Username" sub={owner.username || "—"}><span className="text-xs text-gray-500 px-2 py-1 rounded" style={{ background: "rgba(31,41,55,0.8)" }}>{owner.username || "—"}</span></R>
        <R label="Email" sub={owner.email || "—"}><span className="text-xs text-gray-500 px-2 py-1 rounded" style={{ background: "rgba(31,41,55,0.8)" }}>{owner.email || "—"}</span></R>
        <R label="Password">
          {editPw ? (
            <div className="space-y-2 w-64">
              <input type="password" placeholder="New password" value={newPw} onChange={e => setNewPw(e.target.value)} className={inputCls} style={inputStyle} />
              <input type="password" placeholder="Confirm" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} className={inputCls} style={inputStyle} />
              {pwErr && <p className="text-red-400 text-xs">{pwErr}</p>}
              <div className="flex gap-2">
                <button onClick={changePw} className="flex-1 py-1.5 text-white text-xs rounded-lg" style={{ background: "#2563eb" }}>Save</button>
                <button onClick={() => setEditPw(false)} className="flex-1 py-1.5 text-gray-400 text-xs rounded-lg" style={{ background: "rgba(31,41,55,0.8)" }}>Cancel</button>
              </div>
            </div>
          ) : <button onClick={() => setEditPw(true)} className="px-3 py-1.5 text-white text-xs rounded-lg border" style={{ background: "rgba(31,41,55,0.8)", borderColor: "rgba(55,65,81,0.4)" }}>Change Password</button>}
        </R>
      </S>
      <S title="AI Preferences">
        <R label="Default Model" sub="Saved to apex_settings">
          <select value={settings.aiModel || "gpt-4o"} onChange={e => save({ aiModel: e.target.value })} className="rounded-lg px-3 py-1.5 text-sm text-white border focus:outline-none" style={{ background: "rgba(31,41,55,0.8)", borderColor: "rgba(55,65,81,0.4)" }}>
            <option value="gpt-4o">GPT-4o</option><option value="gpt-4o-mini">GPT-4o mini</option><option value="gpt-4-turbo">GPT-4 Turbo</option><option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
          </select>
        </R>
        <R label="AI Memory" sub="apex_ai_memory"><button onClick={() => { saveJSON("apex_ai_memory", {}); showToast("Memory cleared"); }} className="px-3 py-1.5 text-red-400 text-xs rounded-lg border" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.2)" }}>Clear Memory</button></R>
        <R label="Chat History" sub="apex_ai_chat"><button onClick={() => { saveJSON("apex_ai_chat", []); showToast("History cleared"); }} className="px-3 py-1.5 text-red-400 text-xs rounded-lg border" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.2)" }}>Clear History</button></R>
      </S>
      <S title="Local Storage">
        <div className="space-y-2">
          {[["apex_owner","Owner credentials"],["apex_session","Active session"],["apex_ai_chat","AI chat history"],["apex_ai_memory","AI memory"],["apex_activity_logs","Activity logs"],["apex_settings","Preferences"]].map(([k, desc]) => {
            const v = localStorage.getItem(k); const kb = v ? (new Blob([v]).size / 1024).toFixed(1) : "0";
            return (
              <div key={k} className="flex items-center justify-between text-xs">
                <div><code className="text-blue-300 px-1.5 py-0.5 rounded text-xs" style={{ background: "rgba(31,41,55,0.8)" }}>{k}</code><p className="text-gray-600 mt-0.5">{desc}</p></div>
                <span className="text-gray-500 ml-4 flex-shrink-0">{kb} KB</span>
              </div>
            );
          })}
        </div>
      </S>
      <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: "rgba(239,68,68,0.2)", background: "rgba(239,68,68,0.05)" }}>
        <h2 className="text-red-400 font-semibold text-sm">Danger Zone</h2>
        <p className="text-gray-400 text-xs">Permanently erase all local data. Cannot be undone.</p>
        <button onClick={() => { if (confirm("Wipe ALL local data? You will need to set up again.")) { ["apex_owner","apex_session","apex_ai_chat","apex_ai_memory","apex_ai_actions","apex_activity_logs","apex_settings"].forEach(k => localStorage.removeItem(k)); window.location.reload(); } }} className="px-4 py-2 text-red-400 text-sm rounded-lg border transition-all" style={{ background: "rgba(239,68,68,0.1)", borderColor: "rgba(239,68,68,0.3)" }}>Wipe All Local Data</button>
      </div>
    </div>
  );
}

// ── AI Command Center ─────────────────────────────────────────────────────────
const KEYS = { chat: "apex_ai_chat", memory: "apex_ai_memory", settings: "apex_settings" };
const QUICK_PROMPTS = [
  { label: "📊 Full health check", prompt: "Run a complete infrastructure health check across all connected GitHub repos and Vercel deployments. What needs attention right now?" },
  { label: "🕸️ Find stale repos", prompt: "Which of my GitHub repos are stale? Prioritised list of what to archive, keep, or review." },
  { label: "⚠️ Diagnose failures", prompt: "Analyse my failed Vercel deployments and diagnose what's likely wrong with each." },
  { label: "🧹 Cleanup plan", prompt: "Build a cleanup action plan — stale repos, dead branches, old preview deployments. Prioritised." },
  { label: "🔁 Spot duplicates", prompt: "Look through my repos and identify any that seem like duplicates or abandoned forks." },
  { label: "💡 Optimise structure", prompt: "How should I better organise my GitHub repos and Vercel projects?" },
  { label: "🧠 What do you know?", prompt: "Tell me everything you currently know and remember about me and my infrastructure." },
];

function getInfraSnapshot() {
  const gh = window.__apexRuntime?.github;
  const vc = window.__apexRuntime?.vercel;
  const lines = [];
  if (gh?.connected) {
    const repos = gh.repos || [];
    const stale = repos.filter(r => Date.now() - new Date(r.updated_at) > 90 * 86400000);
    lines.push(`GitHub connected as @${gh.user?.login}. ${repos.length} repos (${repos.filter(r=>!r.private).length} public, ${repos.filter(r=>r.private).length} private). ${stale.length} stale >90d.`);
    if (repos.length) {
      const recent = [...repos].sort((a,b) => new Date(b.updated_at)-new Date(a.updated_at)).slice(0,10);
      lines.push(`Most active: ${recent.map(r=>`${r.name}(${new Date(r.updated_at).toLocaleDateString()})`).join(", ")}`);
      if (stale.length) lines.push(`Stale: ${stale.slice(0,8).map(r=>r.name).join(", ")}`);
    }
  } else lines.push("GitHub: not connected this session.");
  if (vc?.connected) {
    const deps = vc.deployments || []; const projs = vc.projects || [];
    lines.push(`Vercel connected as ${vc.user?.email||vc.user?.name}. ${projs.length} projects, ${deps.length} deployments (${deps.filter(d=>d.state==="ERROR").length} failed, ${deps.filter(d=>d.target!=="production").length} preview).`);
  } else lines.push("Vercel: not connected this session.");
  return lines.join("\n");
}

function buildSystemPrompt(memory) {
  return `You are ApexControl AI — an elite personal DevOps co-pilot. Private, local-first, single-owner system.

## LIVE INFRASTRUCTURE
${getInfraSnapshot()}

## REMEMBERED FACTS
${(memory.facts||[]).map(f=>`• ${f}`).join("\n") || "None yet."}

## OBSERVED PATTERNS
${(memory.patterns||[]).map(p=>`• ${p}`).join("\n") || "None yet."}

## ACTIVE RECOMMENDATIONS
${(memory.recommendations||[]).slice(-10).map(r=>`• ${r}`).join("\n") || "None."}

## INFRA SUMMARIES
${memory.repoSummary ? `GitHub: ${memory.repoSummary}` : ""}
${memory.deploymentSummary ? `Vercel: ${memory.deploymentSummary}` : ""}

## HOW YOU BEHAVE
- Be direct, technical, proactive. Reference specific repo/project names from the live data above.
- When you learn something new, note it as: 📌 Memory: [fact]
- Never auto-execute destructive actions. Always present a plan for owner approval.
- If infra not connected, suggest connecting it.
- Session #${memory.sessionCount||1}. You are speaking to the owner only.`;
}

function renderMD(text) {
  return text
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
    .replace(/`([^`]+)`/g,'<code style="background:rgba(31,41,55,0.8);color:#93c5fd;padding:1px 4px;border-radius:4px;font-size:11px;font-family:monospace">$1</code>')
    .replace(/^### (.+)$/gm,'<p style="color:#fff;font-weight:600;margin:12px 0 4px">$1</p>')
    .replace(/^## (.+)$/gm,'<p style="color:#fff;font-weight:700;margin:16px 0 6px">$1</p>')
    .replace(/^(\d+)\. (.+)$/gm,'<div style="display:flex;gap:8px;margin:2px 0"><span style="color:#c084fc;font-family:monospace;font-size:11px;margin-top:1px;flex-shrink:0">$1.</span><span>$2</span></div>')
    .replace(/^[-•–] (.+)$/gm,'<div style="display:flex;gap:8px;margin:2px 0"><span style="color:#4b5563;flex-shrink:0;margin-top:1px">–</span><span>$1</span></div>')
    .replace(/📌 Memory: (.+)/g,'<div style="margin-top:8px;padding:8px 12px;border-radius:8px;background:rgba(168,85,247,0.1);border:1px solid rgba(168,85,247,0.2);color:#d8b4fe;font-size:12px">📌 <strong>Memory saved:</strong> $1</div>')
    .replace(/\n\n/g,'<div style="height:8px"></div>')
    .replace(/\n/g,"<br/>");
}

function AIPage() {
  const [apiKey, setApiKey] = useState("");
  const [keyActive, setKeyActive] = useState(false);
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [showKeyText, setShowKeyText] = useState(false);
  const [messages, setMessages] = useState(() => loadJSON(KEYS.chat, []));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [memory, setMemory] = useState(() => loadJSON(KEYS.memory, { facts:[], patterns:[], recommendations:[], sessionCount:0 }));
  const [model, setModel] = useState(() => loadJSON(KEYS.settings, {}).aiModel || "gpt-4o");
  const [showMemPanel, setShowMemPanel] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    const mem = loadJSON(KEYS.memory, { facts:[], patterns:[], recommendations:[], sessionCount:0 });
    const updated = { ...mem, sessionCount: (mem.sessionCount||0)+1 };
    saveJSON(KEYS.memory, updated); setMemory(updated);
    if (window.__apexRuntime?.openaiKey) setKeyActive(true);
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  function getKey() { return window.__apexRuntime?.openaiKey || ""; }

  function activateKey() {
    if (!apiKey.trim()) return;
    if (!window.__apexRuntime) window.__apexRuntime = {};
    window.__apexRuntime.openaiKey = apiKey.trim();
    setKeyActive(true); setShowKeyPanel(false); setApiKey("");
    logActivity("OpenAI key activated", "success");
  }

  function deactivateKey() {
    if (window.__apexRuntime) window.__apexRuntime.openaiKey = null;
    setKeyActive(false); logActivity("OpenAI key cleared", "info");
  }

  function extractMemory(userMsg, replyText, mem) {
    const updated = { ...mem };
    const memLines = replyText.match(/📌 Memory: (.+)/g) || [];
    if (memLines.length) updated.facts = [...new Set([...(mem.facts||[]), ...memLines.map(l=>l.replace("📌 Memory: ","").trim())])].slice(-30);
    const lower = userMsg.toLowerCase();
    const patterns = [...(mem.patterns||[])];
    if (lower.includes("stale") && !patterns.includes("Frequently asks about stale repos")) patterns.push("Frequently asks about stale repos");
    if (lower.includes("clean") && !patterns.includes("Interested in cleanup workflows")) patterns.push("Interested in cleanup workflows");
    if ((lower.includes("fail")||lower.includes("diagnos")) && !patterns.includes("Monitors failed deployments")) patterns.push("Monitors failed deployments");
    updated.patterns = patterns.slice(-15);
    const recs = replyText.match(/^\d+\. (.{20,120})/gm) || [];
    if (recs.length) updated.recommendations = [...new Set([...(mem.recommendations||[]),...recs.map(r=>r.replace(/^\d+\. /,""))])].slice(-20);
    const gh = window.__apexRuntime?.github;
    const vc = window.__apexRuntime?.vercel;
    if (gh?.repos?.length && (lower.includes("repo")||lower.includes("github")||lower.includes("health"))) updated.repoSummary = `${gh.repos.length} repos. Stale: ${gh.repos.filter(r=>Date.now()-new Date(r.updated_at)>90*86400000).length}. Analysed: ${new Date().toLocaleDateString()}.`;
    if (vc?.deployments?.length && (lower.includes("deploy")||lower.includes("vercel"))) updated.deploymentSummary = `${vc.deployments.length} deployments. Failed: ${vc.deployments.filter(d=>d.state==="ERROR").length}. Analysed: ${new Date().toLocaleDateString()}.`;
    updated.lastUpdated = new Date().toISOString();
    saveJSON(KEYS.memory, updated); setMemory(updated);
  }

  async function send(text) {
    const key = getKey();
    if (!key) { setShowKeyPanel(true); return; }
    const content = (text || input).trim();
    if (!content) return;
    setInput("");
    const userMsg = { role: "user", content, ts: Date.now() };
    const updated = [...messages, userMsg];
    setMessages(updated); saveJSON(KEYS.chat, updated.slice(-120));
    setLoading(true);
    const mem = loadJSON(KEYS.memory, {});
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: [{ role:"system", content: buildSystemPrompt(mem) }, ...updated.slice(-40).map(m=>({ role:m.role, content:m.content }))], temperature: 0.35, max_tokens: 2500 })
      });
      if (!res.ok) { const e = await res.json().catch(()=>({})); throw new Error(e.error?.message || `API error ${res.status}`); }
      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || "No response.";
      const asstMsg = { role:"assistant", content:reply, ts:Date.now() };
      const final = [...updated, asstMsg];
      setMessages(final); saveJSON(KEYS.chat, final.slice(-120));
      extractMemory(content, reply, mem);
      logActivity("AI query", "success", content.slice(0,60));
    } catch (e) {
      const errMsg = { role:"assistant", content:`❌ **Error:** ${e.message}`, ts:Date.now(), isError:true };
      const final = [...updated, errMsg];
      setMessages(final); saveJSON(KEYS.chat, final.slice(-120));
      logActivity("AI error", "error", e.message);
    }
    setLoading(false);
  }

  const totalMem = (memory.facts?.length||0)+(memory.patterns?.length||0)+(memory.recommendations?.length||0);

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 104px)" }}>
      <div className="flex items-center justify-between mb-3 flex-shrink-0 flex-wrap gap-2">
        <div><h1 className="text-xl font-bold text-white">AI Command Center</h1><p className="text-gray-500 text-xs mt-0.5">Local-first · Memory in localStorage · Context-aware DevOps co-pilot</p></div>
        <div className="flex items-center gap-2 flex-wrap">
          <select value={model} onChange={e => { setModel(e.target.value); const s = loadJSON(KEYS.settings,{}); saveJSON(KEYS.settings,{...s,aiModel:e.target.value}); }} className="rounded-lg px-2.5 py-1.5 text-xs text-white border focus:outline-none" style={{ background:"rgba(31,41,55,0.6)", borderColor:"rgba(55,65,81,0.4)" }}>
            <option value="gpt-4o">GPT-4o</option><option value="gpt-4o-mini">GPT-4o mini</option><option value="gpt-4-turbo">GPT-4 Turbo</option><option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
          </select>
          <button onClick={() => setShowMemPanel(v=>!v)} className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-all" style={{ background: showMemPanel ? "rgba(168,85,247,0.15)" : "rgba(31,41,55,0.6)", borderColor: showMemPanel ? "rgba(168,85,247,0.3)" : "rgba(55,65,81,0.4)", color: showMemPanel ? "#d8b4fe" : "#9ca3af" }}>
            🧠 Memory {totalMem > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-purple-600 text-white text-xs flex items-center justify-center">{totalMem>9?"9+":totalMem}</span>}
          </button>
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs" style={{ background: keyActive ? "rgba(34,197,94,0.1)" : "rgba(234,179,8,0.1)", borderColor: keyActive ? "rgba(34,197,94,0.2)" : "rgba(234,179,8,0.2)", color: keyActive ? "#4ade80" : "#fbbf24" }}>
            <div className={`w-1.5 h-1.5 rounded-full ${keyActive?"bg-green-400 animate-pulse":"bg-yellow-400"}`} />{keyActive ? "AI Active" : "No Key"}
          </div>
          <button onClick={() => setShowKeyPanel(v=>!v)} className="px-3 py-1.5 text-white text-xs rounded-lg border transition-all" style={{ background:"rgba(31,41,55,0.6)", borderColor:"rgba(55,65,81,0.4)" }}>{keyActive ? "Key ✓" : "Set Key"}</button>
          {messages.length > 0 && <button onClick={() => { setMessages([]); saveJSON(KEYS.chat,[]); }} className="px-3 py-1.5 text-gray-500 text-xs rounded-lg border" style={{ background:"rgba(31,41,55,0.6)", borderColor:"rgba(55,65,81,0.4)" }}>Clear</button>}
        </div>
      </div>

      {showKeyPanel && (
        <div className="mb-3 flex-shrink-0 rounded-xl border p-4 space-y-3" style={{ borderColor:"rgba(55,65,81,0.4)", background:"rgba(17,24,39,0.8)" }}>
          <div className="flex items-center justify-between"><p className="text-white text-sm font-semibold">OpenAI API Key</p><button onClick={()=>setShowKeyPanel(false)} className="text-gray-600 text-xs">✕</button></div>
          <p className="text-gray-500 text-xs">Stored in <code style={{background:"rgba(31,41,55,0.8)",color:"#93c5fd",padding:"1px 4px",borderRadius:"4px"}}>window.__apexRuntime.openaiKey</code> only. Cleared on refresh. Never written to localStorage.</p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input type={showKeyText?"text":"password"} placeholder="sk-..." value={apiKey} onChange={e=>setApiKey(e.target.value)} onKeyDown={e=>e.key==="Enter"&&activateKey()} autoFocus className="w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none border pr-16" style={{ background:"rgba(31,41,55,0.6)", borderColor:"rgba(55,65,81,0.4)" }} />
              <button onClick={()=>setShowKeyText(v=>!v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs">{showKeyText?"Hide":"Show"}</button>
            </div>
            <button onClick={activateKey} disabled={!apiKey.trim()} className="px-4 py-2.5 text-white text-sm rounded-xl font-medium disabled:opacity-40" style={{ background:"#9333ea" }}>Activate</button>
            {keyActive && <button onClick={deactivateKey} className="px-3 py-2.5 text-red-400 text-xs rounded-xl border" style={{ background:"rgba(31,41,55,0.6)", borderColor:"rgba(55,65,81,0.4)" }}>Clear</button>}
          </div>
        </div>
      )}

      <div className="flex gap-4 flex-1 min-h-0">
        <div className="flex-1 flex flex-col min-w-0 rounded-xl border overflow-hidden" style={{ borderColor:"rgba(55,65,81,0.4)", background:"rgba(17,24,39,0.3)" }}>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-5 py-8">
                <div className="w-16 h-16 rounded-2xl border flex items-center justify-center text-3xl" style={{ background:"rgba(168,85,247,0.1)", borderColor:"rgba(168,85,247,0.2)" }}>🤖</div>
                <div><p className="text-white font-semibold">ApexControl AI</p><p className="text-gray-500 text-sm max-w-xs mt-1 leading-relaxed">Your private DevOps co-pilot. I remember your infrastructure and get smarter every session.</p>{memory.sessionCount>1&&<p className="text-purple-400 text-xs mt-1">Session #{memory.sessionCount} · {totalMem} things remembered</p>}</div>
                {!keyActive && <button onClick={()=>setShowKeyPanel(true)} className="px-5 py-2.5 text-white text-sm rounded-xl font-medium" style={{ background:"#9333ea" }}>Set OpenAI Key to Begin</button>}
                {keyActive && memory.repoSummary && <div className="px-4 py-3 rounded-xl border text-xs text-gray-400 text-left max-w-xs" style={{ background:"rgba(31,41,55,0.6)", borderColor:"rgba(55,65,81,0.3)" }}><p className="text-gray-300 font-medium mb-1">Last known state:</p><p>{memory.repoSummary}</p>{memory.deploymentSummary&&<p className="mt-1">{memory.deploymentSummary}</p>}</div>}
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2.5 ${msg.role==="user"?"justify-end":"justify-start"}`}>
                {msg.role==="assistant" && <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 mt-0.5" style={{ background:"rgba(168,85,247,0.15)", border:"1px solid rgba(168,85,247,0.2)" }}>🤖</div>}
                <div className={`max-w-4/5 rounded-2xl px-4 py-3 text-sm leading-relaxed`} style={{ maxWidth:"82%", background: msg.role==="user" ? "#2563eb" : msg.isError ? "rgba(127,29,29,0.3)" : "rgba(31,41,55,0.7)", color: msg.isError ? "#fca5a5" : "#e5e7eb", border: msg.role==="user" ? "none" : msg.isError ? "1px solid rgba(239,68,68,0.2)" : "1px solid rgba(55,65,81,0.3)", borderRadius: msg.role==="user" ? "16px 4px 16px 16px" : "4px 16px 16px 16px" }}>
                  {msg.role==="assistant" ? <div dangerouslySetInnerHTML={{ __html: renderMD(msg.content) }} /> : <p>{msg.content}</p>}
                  <p className="text-xs mt-2" style={{ color: msg.role==="user" ? "rgba(147,197,253,0.5)" : "#374151" }}>{msg.ts ? new Date(msg.ts).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) : ""}</p>
                </div>
                {msg.role==="user" && <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 mt-0.5" style={{ background:"rgba(37,99,235,0.2)", border:"1px solid rgba(59,130,246,0.2)" }}>👤</div>}
              </div>
            ))}
            {loading && (
              <div className="flex gap-2.5 justify-start">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm" style={{ background:"rgba(168,85,247,0.15)", border:"1px solid rgba(168,85,247,0.2)" }}>🤖</div>
                <div className="rounded-2xl px-4 py-3.5 border" style={{ background:"rgba(31,41,55,0.7)", borderColor:"rgba(55,65,81,0.3)", borderRadius:"4px 16px 16px 16px" }}>
                  <div className="flex gap-1.5 items-center">{[0,1,2].map(i=><div key={i} className="w-1.5 h-1.5 rounded-full animate-bounce bg-purple-400" style={{ animationDelay:`${i*0.12}s` }} />)}</div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="flex-shrink-0 p-3 border-t" style={{ borderColor:"rgba(31,41,55,0.5)", background:"rgba(17,24,39,0.5)" }}>
            <div className="flex gap-2">
              <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}} placeholder={keyActive?"Ask anything about your infra… (Enter to send)":"Activate your OpenAI key first…"} disabled={!keyActive||loading} rows={2} className="flex-1 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none border resize-none disabled:opacity-40" style={{ background:"rgba(31,41,55,0.6)", borderColor:"rgba(55,65,81,0.4)" }} />
              <button onClick={()=>send()} disabled={!keyActive||loading||!input.trim()} className="w-10 rounded-xl text-white text-lg font-bold transition-all flex-shrink-0 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed" style={{ background:"#9333ea" }}>{loading?"…":"↑"}</button>
            </div>
          </div>
        </div>

        <div className="w-56 flex-shrink-0 space-y-3 overflow-y-auto">
          <div className="rounded-xl border p-3" style={{ borderColor:"rgba(55,65,81,0.4)", background:"rgba(17,24,39,0.6)" }}>
            <p className="text-xs text-gray-500 font-semibold mb-2 uppercase tracking-wide">Quick Actions</p>
            <div className="space-y-1">
              {QUICK_PROMPTS.map(q => <button key={q.label} onClick={()=>send(q.prompt)} disabled={!keyActive||loading} className="w-full text-left px-3 py-2 rounded-lg border text-xs transition-all disabled:opacity-30 leading-snug" style={{ background:"rgba(31,41,55,0.5)", borderColor:"rgba(55,65,81,0.2)", color:"#9ca3af" }}>{q.label}</button>)}
            </div>
          </div>

          {showMemPanel && (
            <div className="rounded-xl border p-3 space-y-3" style={{ borderColor:"rgba(168,85,247,0.2)", background:"rgba(168,85,247,0.05)" }}>
              <div className="flex items-center justify-between"><p className="text-xs text-purple-300 font-semibold uppercase tracking-wide">🧠 Memory</p><button onClick={()=>{saveJSON(KEYS.memory,{facts:[],patterns:[],recommendations:[],sessionCount:memory.sessionCount});setMemory({facts:[],patterns:[],recommendations:[],sessionCount:memory.sessionCount});}} className="text-xs text-gray-600 hover:text-red-400">Clear</button></div>
              {(memory.facts?.length>0) && <div><p className="text-xs text-gray-500 mb-1.5 font-medium">Facts</p><div className="space-y-1">{memory.facts.map((f,i)=><div key={i} className="text-xs text-gray-300 rounded px-2 py-1.5 leading-relaxed" style={{ background:"rgba(31,41,55,0.5)" }}>{f.slice(0,90)}{f.length>90?"…":""}</div>)}</div></div>}
              {(memory.patterns?.length>0) && <div><p className="text-xs text-gray-500 mb-1.5 font-medium">Patterns</p><div className="space-y-1">{memory.patterns.map((p,i)=><div key={i} className="text-xs rounded px-2 py-1.5" style={{ background:"rgba(37,99,235,0.1)", color:"#93c5fd" }}>{p}</div>)}</div></div>}
              {(memory.recommendations?.length>0) && <div><p className="text-xs text-gray-500 mb-1.5 font-medium">Recommendations</p><div className="space-y-1">{memory.recommendations.slice(-5).map((r,i)=><div key={i} className="text-xs text-gray-400 rounded px-2 py-1.5 leading-relaxed" style={{ background:"rgba(31,41,55,0.5)" }}>{r.slice(0,80)}{r.length>80?"…":""}</div>)}</div></div>}
              {totalMem===0&&<p className="text-xs text-gray-600 text-center py-2">Builds automatically as you chat.</p>}
              <div className="pt-1 border-t text-xs space-y-0.5" style={{ borderColor:"rgba(55,65,81,0.4)", color:"#374151" }}>
                <div className="flex justify-between"><span>Session</span><span>#{memory.sessionCount}</span></div>
                <div className="flex justify-between"><span>Messages</span><span>{messages.length}</span></div>
              </div>
            </div>
          )}

          <div className="rounded-xl border p-3 space-y-2" style={{ borderColor:"rgba(55,65,81,0.4)", background:"rgba(17,24,39,0.6)" }}>
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Session</p>
            <div className="space-y-1 text-xs">
              {[["Model", <span style={{color:"#c084fc"}}>{model}</span>],["Messages",messages.length],["Memory",`${totalMem} items`],["Key",<span style={{color:keyActive?"#4ade80":"#fbbf24"}}>{keyActive?"Active":"Not set"}</span>]].map(([k,v])=>(
                <div key={k} className="flex justify-between"><span style={{color:"#4b5563"}}>{k}</span><span className="text-white">{v}</span></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [auth, setAuth] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!window.__apexRuntime) window.__apexRuntime = {};
    try {
      const sess = JSON.parse(localStorage.getItem("apex_session") || "null");
      if (sess && sess.expires > Date.now() && localStorage.getItem("apex_owner")) setAuth(true);
    } catch {}
    setChecking(false);
  }, []);

  if (checking) return (
    <div style={{ minHeight:"100vh", background:"#030712", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ display:"flex", gap:"6px" }}>{[0,1,2].map(i=><div key={i} className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay:`${i*0.15}s` }} />)}</div>
    </div>
  );

  if (!auth) return <AuthScreen onAuthenticated={() => setAuth(true)} />;

  return (
    <BrowserRouter>
      <AppShell onLogout={() => { setAuth(false); localStorage.removeItem("apex_session"); if(window.__apexRuntime) window.__apexRuntime={}; }}>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/github" element={<GitHubPage />} />
          <Route path="/vercel" element={<VercelPage />} />
          <Route path="/ai" element={<AIPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/logs" element={<ActivityPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
