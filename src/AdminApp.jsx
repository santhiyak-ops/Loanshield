import { useEffect, useState } from "react";
import {
  Activity, BookOpen, Check, ChevronRight, CircleHelp, FilePlus2, Fingerprint,
  Globe2, LoaderCircle, LockKeyhole, LogOut, RefreshCw, Shield, ShieldAlert, Users, X,
} from "lucide-react";

async function adminApi(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The request could not be completed.");
  return data;
}

const adminSections = [
  ["overview", "Overview", Activity],
  ["users", "Users", Users],
  ["education", "Education", BookOpen],
  ["quiz", "Quiz questions", CircleHelp],
];

export default function AdminApp({ account, onLogout }) {
  const [section, setSection] = useState("overview");
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [pageError, setPageError] = useState("");
  const [loading, setLoading] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    setPageError("");
    try {
      const [nextStats, nextHealth] = await Promise.all([
        adminApi("/api/admin/statistics"),
        adminApi("/api/health"),
      ]);
      setStats(nextStats);
      setHealth(nextHealth);
    } catch (error) { setPageError(error.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (section === "overview") loadOverview(); }, [section]);

  return <main className="admin-shell">
    <header className="admin-topbar">
      <a className="admin-brand" href="/" aria-label="LoanShield"><span className="admin-logo"><Shield size={22} /></span><span><b>LoanShield</b><small>ADMIN CONSOLE</small></span></a>
      <div className="admin-session"><span className="admin-live"><i />Administrator mode</span><span className="admin-email">{account.email}</span><button className="admin-logout" onClick={onLogout}><LogOut size={15} />Sign out</button></div>
    </header>
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-side-title">MANAGEMENT</div>
        <nav aria-label="Administrator navigation">{adminSections.map(([id, label, Icon]) => <button key={id} onClick={() => { setSection(id); setPageError(""); }} className={`admin-nav-item ${section === id ? "selected" : ""}`}><Icon size={17} />{label}<ChevronRight size={14} /></button>)}</nav>
        <div className="admin-sidebar-note"><Fingerprint size={17} /><b>Privacy-aware analytics</b><p>Only opted-in scan summaries are stored. Message content is never available to administrators.</p></div>
      </aside>
      <section className="admin-main">
        {section === "overview" && <AdminOverview stats={stats} health={health} loading={loading} error={pageError} onRefresh={loadOverview} />}
        {section === "users" && <UserManagement />}
        {section === "education" && <EducationManagement />}
        {section === "quiz" && <QuizManagement />}
      </section>
    </div>
    <footer className="admin-footer"><span>LoanShield · Restricted administrator controls</span><span><LockKeyhole size={13} /> HttpOnly session</span></footer>
  </main>;
}

function AdminOverview({ stats, health, loading, error, onRefresh }) {
  return <>
    <div className="admin-page-heading"><div><div className="admin-eyebrow">SYSTEM OVERVIEW</div><h1>Platform monitoring</h1><p>Aggregate usage and anonymous scan signals. No message text is exposed here.</p></div><button className="admin-refresh" onClick={onRefresh} disabled={loading}>{loading ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />}Refresh</button></div>
    {error && <AdminError text={error} />}
    <div className="admin-stat-grid">
      <AdminStat Icon={Users} label="Registered users" value={stats?.users ?? "—"} tone="purple" />
      <AdminStat Icon={Activity} label="Messages scanned" value={stats?.total ?? "—"} tone="blue" />
      <AdminStat Icon={ShieldAlert} label="High-risk signals" value={stats?.high ?? "—"} tone="red" />
      <AdminStat Icon={ShieldAlert} label="Medium-risk signals" value={stats?.medium ?? "—"} tone="amber" />
    </div>
    <div className="admin-overview-grid">
      <section className="admin-panel admin-trends"><div className="admin-panel-head"><div><h2>Anonymous detection trends</h2><p>Counts only; no account or message details.</p></div><Activity size={17} /></div>
        {stats?.trends?.length ? <div className="admin-trend-list">{stats.trends.slice(-12).map((row, index) => <div className="admin-trend-row" key={`${row.month}-${row.risk}-${index}`}><span>{row.month}</span><b className={`admin-risk-text ${row.risk}`}>{row.risk}</b><div className="admin-trend-track"><i className={row.risk} style={{ width: `${Math.min(100, row.count * 8)}%` }} /></div><strong>{row.count}</strong></div>)}</div> : <div className="admin-empty">Trends will appear as consented scan summaries are recorded.</div>}
      </section>
      <section className="admin-panel health-panel"><div className="admin-panel-head"><div><h2>Application health</h2><p>Live API and database status.</p></div><Activity size={17} /></div><div className="health-status"><span className="health-status-dot" /><div><b>API service</b><small>{health?.status === "ok" ? "Operational" : "Checking…"}</small></div><span className="health-tag">{health?.status || "checking"}</span></div><div className="health-status"><span className={`health-status-dot ${health?.database === "connected" ? "" : "health-memory"}`} /><div><b>Metadata storage</b><small>{health?.database === "connected" ? "MongoDB connected" : "Local in-memory mode"}</small></div><span className="health-tag">{health?.database || "checking"}</span></div><div className="admin-health-note"><Fingerprint size={15} />Private message text is excluded from all stored scan metadata.</div></section>
    </div>
  </>;
}

function AdminStat({ Icon, label, value, tone }) {
  return <article className="admin-stat"><span className={`admin-stat-icon ${tone}`}><Icon size={18} /></span><div><small>{label}</small><strong>{value}</strong></div></article>;
}

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true); setError("");
    try { setUsers(await adminApi("/api/admin/users")); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const toggle = async (user) => {
    setError(""); setBusyId(user.id);
    try {
      const updated = await adminApi(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "PATCH", body: JSON.stringify({ active: !user.active }) });
      setUsers((items) => items.map((item) => item.id === updated.id ? updated : item));
    } catch (requestError) { setError(requestError.message); }
    finally { setBusyId(""); }
  };
  return <>
    <AdminHeading eyebrow="ACCOUNT CONTROL" title="Registered users" description="Review account status. Deactivated users lose access on their next request." onRefresh={load} loading={loading} />
    {error && <AdminError text={error} />}
    <section className="admin-panel admin-table-panel">{loading ? <AdminLoading /> : users.length ? <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>User</th><th>Registered</th><th>Status</th><th>Access</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><div className="admin-user-cell"><span>{user.displayName.slice(0, 1).toUpperCase()}</span><div><b>{user.displayName}</b><small>{user.email}</small></div></div></td><td>{new Date(user.createdAt).toLocaleDateString()}</td><td><span className={`admin-account-status ${user.active ? "enabled" : "disabled"}`}>{user.active ? "Active" : "Deactivated"}</span></td><td><button className={`admin-action ${user.active ? "deactivate" : "activate"}`} disabled={busyId === user.id} onClick={() => toggle(user)}>{busyId === user.id ? <LoaderCircle size={14} className="spin" /> : user.active ? <X size={14} /> : <Check size={14} />}{user.active ? "Deactivate" : "Reactivate"}</button></td></tr>)}</tbody></table></div> : <div className="admin-empty">No registered user accounts yet.</div>}</section>
  </>;
}

function EducationManagement() {
  const [tips, setTips] = useState([]);
  const [form, setForm] = useState({ titleEn: "", bodyEn: "", titleTa: "", bodyTa: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true); setError("");
    try { setTips(await adminApi("/api/admin/safety-tips")); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const submit = async (event) => {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const created = await adminApi("/api/admin/safety-tips", { method: "POST", body: JSON.stringify(form) });
      setTips((items) => [created, ...items]);
      setForm({ titleEn: "", bodyEn: "", titleTa: "", bodyTa: "" });
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };
  const remove = async (tip) => {
    setError("");
    try {
      await adminApi(`/api/admin/safety-tips/${encodeURIComponent(tip.id)}`, { method: "DELETE" });
      setTips((items) => items.filter((item) => item.id !== tip.id));
    } catch (requestError) { setError(requestError.message); }
  };
  return <>
    <AdminHeading eyebrow="SAFETY CENTER" title="Manage educational content" description="Add bilingual safety tips shown to users in the LoanShield safety center." onRefresh={load} loading={loading} />
    {error && <AdminError text={error} />}
    <div className="admin-content-grid">
      <form className="admin-panel admin-editor" onSubmit={submit}><div className="admin-panel-head"><div><h2>Add safety tip</h2><p>Text only, displayed in English and Tamil.</p></div><FilePlus2 size={17} /></div>
        <div className="admin-form-grid">
          <label>English title<input value={form.titleEn} maxLength={100} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} required /></label>
          <label>Tamil title<input value={form.titleTa} maxLength={100} onChange={(e) => setForm({ ...form, titleTa: e.target.value })} required /></label>
          <label className="wide">English description<textarea value={form.bodyEn} maxLength={500} onChange={(e) => setForm({ ...form, bodyEn: e.target.value })} required /></label>
          <label className="wide">Tamil description<textarea value={form.bodyTa} maxLength={500} onChange={(e) => setForm({ ...form, bodyTa: e.target.value })} required /></label>
        </div><button className="admin-primary" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <FilePlus2 size={15} />}Add tip</button>
      </form>
      <section className="admin-panel admin-managed-list"><div className="admin-panel-head"><div><h2>Published tips</h2><p>{tips.length} additional items</p></div><Globe2 size={17} /></div>{loading ? <AdminLoading /> : tips.length ? tips.map((tip) => <div className="managed-item" key={tip.id}><div><b>{tip.titleEn}</b><p>{tip.titleTa}</p><small>{tip.bodyEn}</small></div><button className="managed-remove" aria-label={`Delete ${tip.titleEn}`} onClick={() => remove(tip)}><X size={15} /></button></div>) : <div className="admin-empty">No additional tips published.</div>}</section>
    </div>
  </>;
}

function QuizManagement() {
  const blank = { questionEn: "", questionTa: "", answersEn: ["", "", ""], answersTa: ["", "", ""], correctIndex: 1 };
  const [questions, setQuestions] = useState([]);
  const [form, setForm] = useState(blank);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true); setError("");
    try { setQuestions(await adminApi("/api/admin/quiz-questions")); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const setAnswer = (language, index, value) => {
    const key = language === "en" ? "answersEn" : "answersTa";
    setForm((current) => ({ ...current, [key]: current[key].map((answer, answerIndex) => answerIndex === index ? value : answer) }));
  };
  const submit = async (event) => {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const created = await adminApi("/api/admin/quiz-questions", { method: "POST", body: JSON.stringify(form) });
      setQuestions((items) => [...items, created]);
      setForm(blank);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };
  const remove = async (question) => {
    setError("");
    try {
      await adminApi(`/api/admin/quiz-questions/${encodeURIComponent(question.id)}`, { method: "DELETE" });
      setQuestions((items) => items.filter((item) => item.id !== question.id));
    } catch (requestError) { setError(requestError.message); }
  };
  return <>
    <AdminHeading eyebrow="AWARENESS QUIZ" title="Manage quiz questions" description="Create or remove bilingual questions and choose which answer is correct." onRefresh={load} loading={loading} />
    {error && <AdminError text={error} />}
    <div className="admin-content-grid quiz-admin-grid">
      <form className="admin-panel admin-editor" onSubmit={submit}><div className="admin-panel-head"><div><h2>Add a question</h2><p>Each language requires three answer choices.</p></div><CircleHelp size={17} /></div>
        <div className="admin-form-grid">
          <label className="wide">English question<input value={form.questionEn} maxLength={300} onChange={(e) => setForm({ ...form, questionEn: e.target.value })} required /></label>
          <label className="wide">Tamil question<input value={form.questionTa} maxLength={300} onChange={(e) => setForm({ ...form, questionTa: e.target.value })} required /></label>
          {form.answersEn.map((answer, index) => <label key={`en-${index}`}>Answer {index + 1} (English)<input value={answer} maxLength={200} onChange={(e) => setAnswer("en", index, e.target.value)} required /></label>)}
          {form.answersTa.map((answer, index) => <label key={`ta-${index}`}>Answer {index + 1} (Tamil)<input value={answer} maxLength={200} onChange={(e) => setAnswer("ta", index, e.target.value)} required /></label>)}
          <label className="wide">Correct answer<select value={form.correctIndex} onChange={(e) => setForm({ ...form, correctIndex: Number(e.target.value) })}><option value={0}>Answer 1</option><option value={1}>Answer 2</option><option value={2}>Answer 3</option></select></label>
        </div><button className="admin-primary" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <FilePlus2 size={15} />}Add question</button>
      </form>
      <section className="admin-panel admin-managed-list"><div className="admin-panel-head"><div><h2>Quiz questions</h2><p>{questions.filter((item) => item.active !== false).length} active</p></div><CircleHelp size={17} /></div>{loading ? <AdminLoading /> : questions.length ? questions.map((question) => <div className={`managed-item ${question.active === false ? "managed-disabled" : ""}`} key={question.id}><div><b>{question.questionEn}</b><p>{question.questionTa}</p><small>{question.active === false ? "Inactive" : "Active · English and Tamil"}</small></div><button className="managed-remove" aria-label={`Delete question ${question.questionEn}`} onClick={() => remove(question)}><X size={15} /></button></div>) : <div className="admin-empty">No questions available.</div>}</section>
    </div>
  </>;
}

function AdminHeading({ eyebrow, title, description, onRefresh, loading }) {
  return <div className="admin-page-heading"><div><div className="admin-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div><button className="admin-refresh" onClick={onRefresh} disabled={loading}>{loading ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />}Refresh</button></div>;
}
function AdminError({ text }) { return <div className="admin-error"><ShieldAlert size={15} />{text}</div>; }
function AdminLoading() { return <div className="admin-loading"><LoaderCircle size={17} className="spin" />Loading…</div>; }
