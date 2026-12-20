import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Check, CircleHelp,
  Clock3, Eye, Fingerprint, Globe2, HandCoins, History, Home, Info, Link2, LoaderCircle,
  LockKeyhole, LogOut, Menu, MessageSquareWarning, ScanLine, Shield, ShieldAlert, ShieldCheck, Sparkles,
  TriangleAlert, X, Zap,
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { englishQuestions, examples, tamilQuestions, translations } from "./data.js";
import AuthScreen from "./AuthScreen.jsx";
import AdminApp from "./AdminApp.jsx";

const navigation = [
  ["dashboard", "navHome", Home], ["scanner", "navScan", ScanLine], ["history", "navHistory", History],
  ["learn", "navLearn", BookOpen], ["quiz", "navQuiz", CircleHelp], ["about", "navAbout", Info],
];
const riskColors = { high: "#fb7185", medium: "#fbbf24", low: "#34d399" };
const ruleLabels = {
  en: {
    guaranteed: "Guaranteed approval claim", no_docs: "No-document promise", advance_fee: "Upfront fee request",
    urgency: "Pressure to act quickly", credentials: "Sensitive credential request", interest_free: "Unusually generous interest claim",
    unverified: "Unverified lender claim", short_url: "Shortened URL", http: "Unencrypted HTTP link", ip_host: "IP-address domain",
    lookalike: "Possible lookalike domain", suspicious_domain: "Unusual domain pattern",
  },
  ta: {
    guaranteed: "கடன் உறுதி எனக் கூறுதல்", no_docs: "ஆவணங்கள் தேவையில்லை என்ற வாக்குறுதி", advance_fee: "முன்பணம் கோருதல்",
    urgency: "அவசரப்படுத்தும் அழுத்தம்", credentials: "ரகசிய விவரங்களைக் கோருதல்", interest_free: "அசாதாரண வட்டி வாக்குறுதி",
    unverified: "சரிபார்க்கப்படாத கடன் நிறுவனம்", short_url: "சுருக்கப்பட்ட இணைய இணைப்பு", http: "பாதுகாப்பற்ற HTTP இணைப்பு",
    ip_host: "IP முகவரி இணையதளம்", lookalike: "போலியான இணையதளமாக இருக்கலாம்", suspicious_domain: "சந்தேகமான இணையதள வடிவம்",
  },
};
const ruleExplanations = {
  ta: {
    guaranteed: "உறுதி செய்யப்பட்ட ஒப்புதல் கூற்றுகள் கடன் பெறுபவரை அழுத்துவதற்குப் பயன்படுத்தப்படலாம்; சரிபார்க்கவும்.",
    no_docs: "சரிபார்ப்பு அல்லது ஆவணமின்றி கடன் எனும் வாக்குறுதி தவறாக வழிநடத்தலாம்.",
    advance_fee: "கடன் வழங்குவதற்கு முன் கட்டணம் கேட்பது பொதுவான மோசடி எச்சரிக்கை அறிகுறி.",
    urgency: "அவசரப்படுத்துவது கடன் வழங்குநரைச் சரிபார்க்காமல் செயல்பட வைக்கலாம்.",
    credentials: "OTP, PIN அல்லது கடவுச்சொல்லைப் பகிர வேண்டாம். கடன் நிறுவனம் வங்கி ரகசியங்களைக் கேட்காது.",
    interest_free: "அசாதாரண வட்டியில்லா வாக்குறுதிக்குப் பின்னால் மறைமுக கட்டணங்கள் இருக்கலாம்.",
    unverified: "உடனடி அல்லது அரசு அங்கீகாரம் எனும் கூற்றை சுயமாகச் சரிபார்க்கவும்.",
    short_url: "சுருக்கப்பட்ட இணைப்பு அதன் உண்மையான முகவரியை மறைக்கிறது; திறப்பதற்கு முன் சரிபார்க்கவும்.",
    http: "இந்த இணைப்பு HTTP பயன்படுத்துகிறது; இது பாதுகாப்பான குறியாக்கம் அல்ல. HTTPS இருந்தாலும் நம்பகத்தன்மை உறுதி இல்லை.",
    ip_host: "அறியப்பட்ட டொமைனுக்கு பதிலாக நேரடி IP முகவரி இருப்பதால் கூடுதல் கவனம் தேவை.",
    lookalike: "இந்த டொமைன் கடன் நிறுவனத்தைப் போலத் தோன்றலாம்; அதிகாரப்பூர்வ தளத்துடன் ஒப்பிடுங்கள்.",
    suspicious_domain: "இந்த டொமைன் தற்காலிக அல்லது ஏமாற்றும் இணைப்புகளில் காணப்படும் வடிவத்தைக் கொண்டுள்ளது.",
  },
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function Logo({ small = false }) {
  return <div className={`brand-mark ${small ? "brand-mark-sm" : ""}`}><Shield size={small ? 20 : 24} strokeWidth={2.2} /><span className="brand-lock"><LockKeyhole size={small ? 8 : 10} /></span></div>;
}

function App() {
  const [language, setLanguage] = useState("en");
  const [account, setAccount] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [stats, setStats] = useState({ total: 0, high: 0, medium: 0, low: 0 });
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState("");
  const [scanError, setScanError] = useState("");
  const [loading, setLoading] = useState(false);
  const [saveHistory, setSaveHistory] = useState(false);
  const [scanLanguage, setScanLanguage] = useState("auto");
  const [linkValue, setLinkValue] = useState("");
  const [linkResult, setLinkResult] = useState(null);
  const [linkError, setLinkError] = useState("");
  const [linkLoading, setLinkLoading] = useState(false);
  const t = translations[language];
  useEffect(() => {
    api("/api/auth/me")
      .then(({ account: current }) => setAccount(current))
      .catch(() => setAccount(null))
      .finally(() => setAuthLoading(false));
  }, []);
  const refresh = async () => {
    try {
      const [nextStats, nextHistory] = await Promise.all([api("/api/statistics"), api("/api/history")]);
      setStats(nextStats);
      setHistory(nextHistory);
    } catch (error) {
      setScanError(error.message === "Failed to fetch" ? t.error : error.message);
    }
  };
  useEffect(() => { if (account?.role === "user") refresh(); }, [account?.id, account?.role]);
  useEffect(() => { setMobileOpen(false); }, [page]);

  const navigate = (next) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  useEffect(() => {
    const handler = (event) => navigate(event.detail);
    window.addEventListener("navigate-page", handler);
    return () => window.removeEventListener("navigate-page", handler);
  }, []);
  const runScan = async () => {
    setScanError("");
    if (message.trim().length < 3) { setScanError(language === "ta" ? "குறைந்தது 3 எழுத்துகள் உள்ள செய்தியை உள்ளிடவும்." : "Enter a message with at least 3 characters."); return; }
    setLoading(true);
    try {
      const data = await api("/api/scan", { method: "POST", body: JSON.stringify({ message, language: scanLanguage, saveHistory }) });
      setResult(data);
      await refresh();
      navigate("results");
    } catch (error) { setScanError(error.message === "Failed to fetch" ? t.error : error.message); }
    finally { setLoading(false); }
  };
  const checkLink = async () => {
    setLinkError(""); setLinkResult(null);
    setLinkLoading(true);
    try {
      setLinkResult(await api("/api/link-check", { method: "POST", body: JSON.stringify({ url: linkValue }) }));
    } catch (error) { setLinkError(error.message === "Failed to fetch" ? t.error : error.message); }
    finally { setLinkLoading(false); }
  };
  const logout = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
      setAccount(null);
      setResult(null);
      setMessage("");
      setHistory([]);
      setStats({ total: 0, high: 0, medium: 0, low: 0 });
      setSaveHistory(false);
      setLinkValue("");
      setLinkResult(null);
      setPage("dashboard");
    } catch (error) {
      setScanError(error.message === "Failed to fetch" ? t.error : error.message);
    }
  };
  const loadExample = (sample) => { setMessage(sample.message); setScanError(""); };
  const selectedExamples = examples[language];

  if (authLoading) return <div className="auth-loading"><LoaderCircle size={23} className="spin" /><span>Loading your secure session…</span></div>;
  if (!account) return <AuthScreen onAuthenticated={setAccount} />;
  if (account.role === "admin") return <AdminApp account={account} onLogout={logout} />;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <button className="brand" onClick={() => navigate("landing")} aria-label="LoanShield home">
          <Logo /><span><b>LoanShield</b><small>{t.tagline}</small></span>
        </button>
        <div className="side-label">{language === "ta" ? "பணியிடம்" : "WORKSPACE"}</div>
        <nav className="nav-list" aria-label="Main navigation">
          {navigation.map(([id, label, Icon]) => <button key={id} onClick={() => navigate(id)} className={`nav-item ${page === id ? "nav-active" : ""}`}>
            <Icon size={18} strokeWidth={1.8} /><span>{t[label]}</span>{id === "scanner" && <span className="nav-dot" />}
          </button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card"><div className="privacy-icon"><Fingerprint size={19} /></div><div><b>{t.localOnly}</b><p>{language === "ta" ? "உங்கள் செய்தி தனிப்பட்டதாகவே இருக்கும்." : "Your message stays private."}</p></div><Check size={14} className="privacy-check" /></div>
          <div className="profile-row"><div className="avatar">{account.displayName.slice(0, 1).toUpperCase()}</div><div><b>{account.displayName}</b><small>{language === "ta" ? "பயனர் கணக்கு" : "User account"}</small></div><button className="profile-signout" title={language === "ta" ? "வெளியேறு" : "Sign out"} onClick={logout}><LogOut size={14} /></button></div>
        </div>
      </aside>
      {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle navigation"><Menu size={20} /></button>
          <div className="breadcrumb"><span>LoanShield</span><span className="crumb-slash">/</span><b>{pageTitle(page, t)}</b></div>
          <div className="top-actions">
            <span className="local-pill"><span />{t.localOnly}</span>
            <div className="language-toggle" aria-label="Choose language">
              <button onClick={() => setLanguage("en")} className={language === "en" ? "lang-current" : ""}>EN</button>
              <span />
              <button onClick={() => setLanguage("ta")} className={language === "ta" ? "lang-current" : ""}>தமிழ்</button>
            </div>
            <button className="top-avatar" title={language === "ta" ? "வெளியேறு" : "Sign out"} onClick={logout}>{account.displayName.slice(0, 1).toUpperCase()}</button>
          </div>
        </header>

        <div className="page-content">
          {page === "dashboard" && <Dashboard t={t} stats={stats} history={history} navigate={navigate} language={language} />}
          {page === "landing" && <Landing t={t} language={language} navigate={navigate} />}
          {page === "scanner" && <Scanner t={t} language={language} message={message} setMessage={setMessage} runScan={runScan} loading={loading} error={scanError} examples={selectedExamples} loadExample={loadExample} saveHistory={saveHistory} setSaveHistory={setSaveHistory} scanLanguage={scanLanguage} setScanLanguage={setScanLanguage} linkValue={linkValue} setLinkValue={setLinkValue} checkLink={checkLink} linkResult={linkResult} linkError={linkError} linkLoading={linkLoading} />}
          {page === "results" && <Results t={t} language={language} result={result} message={message} navigate={navigate} />}
          {page === "history" && <HistoryPage t={t} history={history} language={language} navigate={navigate} />}
          {page === "learn" && <Learn t={t} language={language} />}
          {page === "quiz" && <Quiz t={t} language={language} />}
          {page === "about" && <About t={t} language={language} />}
        </div>
        <footer className="footer"><div><Logo small /><span>LoanShield <span className="footer-dot">·</span> {t.footer}</span></div><button onClick={() => navigate("about")}>{t.privacy} <ArrowRight size={13} /></button></footer>
      </main>
    </div>
  );
}

function pageTitle(page, t) {
  const labels = { landing: t.landingTitle, dashboard: t.navHome, scanner: t.navScan, results: t.results, history: t.navHistory, learn: t.navLearn, quiz: t.navQuiz, about: t.navAbout };
  return labels[page] || t.navHome;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Landing({ t, language, navigate }) {
  const isTa = language === "ta";
  const features = [
    { Icon: ScanLine, title: isTa ? "செய்தி பகுப்பாய்வு" : "Message analysis", copy: isTa ? "தமிழ், ஆங்கிலம் மற்றும் பொதுவான Tanglish எச்சரிக்கைச் சொற்களைச் சரிபார்க்கவும்." : "Check English, Tamil, and common Tanglish warning phrases with explainable signals." },
    { Icon: Link2, title: isTa ? "இணைப்பு சரிபார்ப்பு" : "Link pattern checks", copy: isTa ? "இணைப்பைத் திறக்காமல் சுருக்கப்பட்ட URL மற்றும் சந்தேகமான டொமைன்களைப் பாருங்கள்." : "Inspect shortened URLs and suspicious domain patterns without opening links." },
    { Icon: Fingerprint, title: isTa ? "தனியுரிமை முதலில்" : "Privacy by design", copy: isTa ? "செய்தி உரை வரலாற்றில் சேமிக்கப்படாது; வெளிப்புற AI-க்கு அனுப்பப்படாது." : "Message text is not stored in history or forwarded to an external AI service." },
  ];
  return <>
    <section className="landing-hero">
      <div className="landing-copy"><div className="landing-kicker"><span className="live-dot" />{t.landingKicker}</div><h1>{t.landingHeadline}</h1><p>{t.landingDescription}</p><div className="landing-actions"><button className="button-primary" onClick={() => navigate("scanner")}><ScanLine size={16} />{t.landingScan}<ArrowRight size={15} /></button><button className="button-secondary" onClick={() => navigate("dashboard")}>{t.landingDashboard}<ArrowRight size={15} /></button></div><div className="landing-privacy"><LockKeyhole size={15} /><span>{t.landingPrivacy}</span></div></div>
      <div className="landing-visual" aria-hidden="true"><div className="landing-ring ring-a" /><div className="landing-ring ring-b" /><div className="landing-shield"><Logo /></div><div className="landing-tag"><ShieldCheck size={15} />{isTa ? "உள்ளூர் விதிகள்" : "Local rules"}</div><div className="landing-tag tag-second"><Fingerprint size={15} />{isTa ? "தனிப்பட்ட தரவு இல்லை" : "No message storage"}</div></div>
    </section>
    <div className="landing-section-head"><div className="eyebrow">{isTa ? "LoanShield மூலம்" : "BUILT FOR THE MOMENT OF DOUBT"}</div><h2>{isTa ? "உங்கள் முடிவு. தெளிவான அறிகுறிகள்." : "Your decision. Clearer signals."}</h2><p>{isTa ? "உறுதி என்று கூறாமல், சரிபார்க்க வேண்டியவற்றை விளக்குகிறோம்." : "We explain what deserves a second look—without claiming certainty."}</p></div>
    <div className="landing-features">{features.map(({ Icon, title, copy }, index) => <article className="panel landing-feature" key={title}><div className={`learn-icon learn-${index}`}><Icon size={20} /></div><h3>{title}</h3><p>{copy}</p></article>)}</div>
    <div className="landing-disclaimer"><Info size={15} /><span>{t.uncertainty}</span><button className="button-quiet" onClick={() => navigate("learn")}>{t.learnMore}<ArrowRight size={14} /></button></div>
  </>;
}

function Dashboard({ t, stats, history, navigate, language }) {
  const chartData = [{ name: t.lowRisk, value: stats.low }, { name: t.mediumRisk, value: stats.medium }, { name: t.highRisk, value: stats.high }];
  const trendData = useMemo(() => history.slice(0, 7).reverse().map((item, index) => ({ name: new Date(item.createdAt).toLocaleDateString(language === "ta" ? "ta-IN" : "en-US", { month: "short", day: "numeric" }), score: item.score, index })), [history, language]);
  return <>
    <section className="welcome-strip">
      <div className="welcome-copy"><div className="eyebrow"><span className="live-dot" />{t.localOnly}</div><h1>{t.dashboard}</h1><p>{t.welcome}</p><button className="button-primary" onClick={() => navigate("scanner")}><ScanLine size={16} />{t.scanNow}<ArrowRight size={15} /></button></div>
      <div className="welcome-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="shield-glow"><Logo /></div><div className="float-chip chip-top"><ShieldCheck size={15} /> Private</div><div className="float-chip chip-bottom"><Zap size={14} /> Local analysis</div></div>
      <div className="welcome-gradient" />
    </section>
    <div className="stats-grid">
      <StatCard title={t.total} value={stats.total} Icon={ScanLine} tone="blue" note={language === "ta" ? "அனைத்து சரிபார்ப்புகளும்" : "All-time scans"} />
      <StatCard title={t.suspicious} value={stats.high + stats.medium} Icon={TriangleAlert} tone="amber" note={language === "ta" ? "சரிபார்க்க வேண்டியவை" : "Needs a closer look"} />
      <StatCard title={t.safe} value={stats.low} Icon={ShieldCheck} tone="green" note={language === "ta" ? "குறைந்த எச்சரிக்கை அறிகுறிகள்" : "Fewer warning signals"} />
      <StatCard title={t.high} value={stats.high} Icon={ShieldAlert} tone="red" note={language === "ta" ? "உடனடி கவனம்" : "Pause and verify"} />
    </div>
    <div className="dashboard-grid">
      <section className="panel recent-panel">
        <div className="panel-heading"><div><h2>{t.recent}</h2><p>{language === "ta" ? "உங்கள் சமீபத்திய செய்தி சரிபார்ப்புகள்" : "Your latest message checks"}</p></div><button className="button-quiet" onClick={() => navigate("history")}>{t.seeHistory}<ArrowRight size={14} /></button></div>
        {history.length ? <div className="recent-list">{history.slice(0, 4).map((item) => <HistoryRow key={item.id} item={item} language={language} />)}</div> : <EmptyState text={t.noScans} onClick={() => navigate("scanner")} action={t.scanNow} />}
      </section>
      <section className="panel distribution-panel">
        <div className="panel-heading"><div><h2>{t.distribution}</h2><p>{language === "ta" ? "ஒவ்வொரு ஆபத்து நிலையின் எண்ணிக்கை" : "Breakdown by risk level"}</p></div><div className="chart-menu"><span className="tiny-dot blue-dot" />{language === "ta" ? "மொத்தம்" : "All scans"}</div></div>
        {stats.total ? <div className="donut-wrap"><ResponsiveContainer width="100%" height={185}><PieChart><Pie data={chartData} dataKey="value" nameKey="name" innerRadius={57} outerRadius={78} paddingAngle={4} stroke="none">{chartData.map((item, i) => <Cell key={item.name} fill={["#34d399", "#fbbf24", "#fb7185"][i]} />)}</Pie><Tooltip contentStyle={{ background: "#111e31", border: "1px solid #26354a", borderRadius: 10, color: "#e5edf8" }} /></PieChart></ResponsiveContainer><div className="donut-total"><b>{stats.total}</b><small>{language === "ta" ? "சரிபார்ப்பு" : "scans"}</small></div></div> : <EmptyChart />}
        <div className="legend-list">{chartData.map((item, i) => <div key={item.name}><span className="legend-name"><i style={{ background: ["#34d399", "#fbbf24", "#fb7185"][i] }} />{item.name}</span><b>{item.value}</b></div>)}</div>
      </section>
    </div>
    <div className="dashboard-grid bottom-grid">
      <section className="panel trend-panel"><div className="panel-heading"><div><h2>{language === "ta" ? "ஆபத்து மதிப்பெண் போக்கு" : "Risk score trend"}</h2><p>{language === "ta" ? "உங்கள் சமீபத்திய சரிபார்ப்புகள்" : "Your most recent scans"}</p></div><div className="chart-menu"><span className="tiny-dot violet-dot" />{language === "ta" ? "மதிப்பெண்" : "Score"}</div></div>
        {trendData.length > 1 ? <ResponsiveContainer width="100%" height={160}><AreaChart data={trendData}><defs><linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6487ff" stopOpacity={0.28} /><stop offset="100%" stopColor="#6487ff" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#1d2b3f" vertical={false} /><XAxis dataKey="name" tick={{ fill: "#8291a7", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tick={{ fill: "#8291a7", fontSize: 11 }} axisLine={false} tickLine={false} width={28} /><Tooltip contentStyle={{ background: "#111e31", border: "1px solid #26354a", borderRadius: 10 }} /><Area type="monotone" dataKey="score" stroke="#7995ff" fill="url(#scoreFill)" strokeWidth={2} /></AreaChart></ResponsiveContainer> : <EmptyChart text={language === "ta" ? "போக்கைக் காண இன்னும் சரிபார்ப்புகள் தேவை" : "Complete more scans to see your trend"} />}
      </section>
      <section className="tip-card"><div className="tip-icon"><LockKeyhole size={19} /></div><div className="eyebrow">{language === "ta" ? "விரைவு பாதுகாப்பு குறிப்பு" : "QUICK SAFETY TIP"}</div><h3>{language === "ta" ? "OTP-ஐ யாரிடமும் பகிர வேண்டாம்." : "Your OTP is yours alone."}</h3><p>{language === "ta" ? "உண்மையான வங்கி ஊழியரும் உங்கள் OTP அல்லது PIN-ஐ கேட்கமாட்டார்." : "A genuine lender or bank employee will never need your OTP or PIN."}</p><button className="button-quiet" onClick={() => navigate("learn")}>{t.learnMore}<ArrowRight size={14} /></button><div className="tip-decoration"><Shield size={110} /></div></section>
    </div>
  </>;
}

function StatCard({ title, value, Icon, tone, note }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={18} /></div><div className="stat-content"><div className="stat-label">{title}</div><div className="stat-value">{value.toLocaleString()}</div><div className="stat-note">{note}</div></div><div className={`stat-spark ${tone}`}><ArrowUpRight size={15} /></div></div>;
}

function EmptyState({ text, action, onClick }) {
  return <div className="empty-state"><div className="empty-icon"><MessageSquareWarning size={21} /></div><p>{text}</p>{action && <button className="button-secondary" onClick={onClick}>{action}</button>}</div>;
}
function EmptyChart({ text }) { return <div className="empty-chart"><div className="empty-chart-rings"><Shield size={26} /></div><span>{text || "Your distribution appears after your first scan."}</span></div>; }

function HistoryRow({ item, language }) {
  const date = new Date(item.createdAt).toLocaleString(language === "ta" ? "ta-IN" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return <div className="recent-row"><div className={`row-risk-icon ${item.risk}`}><ShieldAlert size={16} /></div><div className="recent-row-copy"><b>{language === "ta" ? "செய்தி சரிபார்ப்பு" : "Message scan"}</b><small><Clock3 size={11} />{date}</small></div><span className={`risk-badge ${item.risk}`}>{riskName(item.risk, language)}</span><div className="row-score"><b>{item.score}</b><small>/100</small></div></div>;
}
function riskName(risk, language) { return language === "ta" ? ({ low: "குறைவு", medium: "மிதமான", high: "அதிக" })[risk] : ({ low: "Low", medium: "Medium", high: "High" })[risk]; }

function Scanner({ t, language, message, setMessage, runScan, loading, error, examples: samples, loadExample, saveHistory, setSaveHistory, scanLanguage, setScanLanguage, linkValue, setLinkValue, checkLink, linkResult, linkError, linkLoading }) {
  const [sampleType, setSampleType] = useState("all");
  const filteredSamples = sampleType === "all" ? samples : samples.filter((item) => item.type === sampleType);
  return <>
    <PageHeading eyebrow={language === "ta" ? "செய்தி பகுப்பாய்வு" : "MESSAGE ANALYSIS"} title={t.scannerTitle} description={t.scannerSub} action={<div className="privacy-stamp"><Fingerprint size={16} />{t.localOnly}</div>} />
    <div className="scanner-layout">
      <section className="panel scanner-panel">
        <div className="scanner-topline"><div className="scanner-icon"><MessageSquareWarning size={19} /></div><div><h2>{t.inputLabel}</h2><p>{language === "ta" ? "செய்தி LoanShield சேவையகத்தில் மட்டும் செயலாக்கப்படும்; வெளிப்புற AI சேவைக்கு அனுப்பப்படாது." : "Text is processed by the LoanShield application server and never sent to an external AI service."}</p></div></div>
        <div className="input-toolbar"><label htmlFor="language-select">{t.language}</label><select id="language-select" value={scanLanguage} onChange={(event) => setScanLanguage(event.target.value)}><option value="auto">{t.auto}</option><option value="en">{t.english}</option><option value="ta">{t.tamil}</option></select></div>
        <textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={5000} placeholder={t.placeholder} aria-label={t.inputLabel} />
        <div className="textarea-meta"><span>{message.length.toLocaleString()} / 5,000 {t.characters}</span><button className="clear-button" onClick={() => setMessage("")}><X size={13} />{t.clear}</button></div>
        <div className="consent-row"><input id="save-history" type="checkbox" checked={saveHistory} onChange={(event) => setSaveHistory(event.target.checked)} /><label htmlFor="save-history"><b>{t.savedPrivacy}</b><small>{t.privacyNote}</small></label></div>
        {error && <div className="inline-error"><TriangleAlert size={15} />{error}</div>}
        <button className="button-primary scan-submit" onClick={runScan} disabled={loading || message.trim().length < 3}>{loading ? <><LoaderCircle className="spin" size={17} />{t.loading}</> : <><ScanLine size={17} />{t.analyze}<ArrowRight size={16} /></>}</button>
      </section>
      <aside className="scanner-aside">
        <div className="panel examples-panel"><div className="panel-heading"><div><h2>{t.samples}</h2><p>{language === "ta" ? "பாதுகாப்பாக பரிசோதிக்க மாதிரிகள்" : "Choose any message to test the scanner"}</p></div><Sparkles size={17} className="sparkle" /></div>
          <div className="filter-pills">{["all", "high", "medium", "low"].map((item) => <button key={item} onClick={() => setSampleType(item)} className={sampleType === item ? "filter-active" : ""}>{item === "all" ? (language === "ta" ? "அனைத்தும்" : "All") : riskName(item, language)}</button>)}</div>
          <div className="sample-list">{filteredSamples.map((sample, index) => <button className="sample-row" key={`${sample.type}-${index}`} onClick={() => loadExample(sample)}><span className={`sample-dot ${sample.type}`} /><span className="sample-copy">{sample.message}</span><ArrowDownRight size={14} /></button>)}</div>
          <div className="demo-count"><BadgeCheck size={14} />{language === "ta" ? "10 ஆங்கிலம் + 10 தமிழ் மாதிரிகள்" : "10 English + 10 Tamil examples"}</div>
        </div>
        <LinkChecker t={t} language={language} linkValue={linkValue} setLinkValue={setLinkValue} checkLink={checkLink} result={linkResult} error={linkError} loading={linkLoading} />
      </aside>
    </div>
  </>;
}

function LinkChecker({ t, language, linkValue, setLinkValue, checkLink, result, error, loading }) {
  return <section className="panel link-checker"><div className="link-heading"><div className="link-icon"><Link2 size={17} /></div><div><h2>{t.linkTitle}</h2><p>{t.linkSub}</p></div></div>
    <form className="link-form" onSubmit={(event) => { event.preventDefault(); checkLink(); }}><input type="text" value={linkValue} onChange={(event) => setLinkValue(event.target.value)} placeholder={t.linkPlaceholder} aria-label={t.linkPlaceholder} /><button className="button-secondary" disabled={loading || linkValue.trim().length < 3}>{loading ? <LoaderCircle size={15} className="spin" /> : <ArrowRight size={15} />}{t.inspect}</button></form>
    {error && <div className="inline-error small-error"><TriangleAlert size={14} />{error}</div>}
    {result && <div className={`link-result ${result.warnings.length ? "link-risk" : "link-clear"}`}><div className="link-result-head">{result.warnings.length ? <TriangleAlert size={16} /> : <ShieldCheck size={16} />}<b>{result.warnings.length ? (language === "ta" ? "எச்சரிக்கை அறிகுறிகள்" : "Caution signals found") : (language === "ta" ? "தெரிந்த ஆபத்து அறிகுறிகள் இல்லை" : "No known pattern detected")}</b></div><code>{result.url}</code>{result.warnings.length ? result.warnings.map((id) => <div key={id} className="link-warning-item">{ruleLabels[language][id]}</div>) : <p>{t.uncertainty}</p>}<small>{language === "ta" ? "இணைப்பைத் திறக்கவில்லை. இது தீங்கற்றது என உறுதி செய்யாது." : "Not opened. Pattern checks cannot confirm a link is safe or malicious."}</small></div>}
  </section>;
}

function Results({ t, language, result, message, navigate }) {
  if (!result) return <div className="panel results-empty"><div className="empty-icon"><ScanLine size={21} /></div><h2>{t.noScans}</h2><button className="button-primary" onClick={() => navigate("scanner")}>{t.scanNow}<ArrowRight size={15} /></button></div>;
  const riskNameFull = ({ low: t.lowRisk, medium: t.mediumRisk, high: t.highRisk })[result.risk];
  const advice = result.recommendation === "stop_verify_report" ? (language === "ta" ? "செய்திக்கு பதிலளிக்க வேண்டாம்; பணம் செலுத்தவோ இணைப்பைத் திறக்கவோ வேண்டாம். கடன் நிறுவனத்தை அதிகாரப்பூர்வ வழியில் சரிபார்த்து, தேவையெனில் புகாரளிக்கவும்." : "Do not reply, pay, or open links. Verify the lender using independently found official contact details; report the message if appropriate.") : result.recommendation === "verify_sender_terms" ? (language === "ta" ? "கடன் நிறுவனத்தையும் அனைத்து கட்டணங்களையும் அதிகாரப்பூர்வ வழியில் சரிபார்க்கவும். அவசர அழுத்தத்தில் செயல்பட வேண்டாம்." : "Independently verify the lender, fees, and terms before proceeding. Don't act under pressure.") : (language === "ta" ? "கடன் நிறுவனத்தை அதிகாரப்பூர்வ வழியில் சரிபார்த்து, OTP/PIN பகிர வேண்டாம்." : "Verify the lender through official channels and never share an OTP or PIN.");
  return <>
    <PageHeading eyebrow={language === "ta" ? "பகுப்பாய்வு முடிந்தது" : "ANALYSIS COMPLETE"} title={t.results} description={t.uncertainty} action={<button className="button-secondary" onClick={() => navigate("scanner")}><ScanLine size={15} />{t.backToScan}</button>} />
    <div className="results-grid">
      <section className={`panel score-panel score-${result.risk}`}><div className="score-head"><div><div className="eyebrow">{t.riskScore}</div><h2>{riskNameFull}</h2></div><span className={`risk-badge ${result.risk}`}>{riskName(result.risk, language)} {language === "ta" ? "ஆபத்து" : "risk"}</span></div>
        <div className="score-meter"><div className="meter-track"><div className="meter-fill" style={{ width: `${result.score}%`, background: riskColors[result.risk] }} /></div><div className="meter-scale"><span>0</span><span>30</span><span>60</span><span>100</span></div></div>
        <div className="score-number"><strong>{result.score}</strong><span>/100</span><div className="score-caption">{language === "ta" ? "கண்டறியப்பட்ட எச்சரிக்கை அறிகுறிகள் அடிப்படையில்" : "based on detected warning signals"}</div></div>
        <div className="risk-range"><div><span className="risk-key low-key" /><b>0–29</b><small>{t.lowRisk}</small></div><div><span className="risk-key medium-key" /><b>30–59</b><small>{t.mediumRisk}</small></div><div><span className="risk-key high-key" /><b>60–100</b><small>{t.highRisk}</small></div></div>
        <div className="uncertainty-note"><Info size={15} /><span>{t.uncertainty}</span></div>
      </section>
      <section className="panel warning-panel"><div className="panel-heading"><div><h2>{t.warnings}</h2><p>{language === "ta" ? "கண்டறியப்பட்ட உள்ளூர் விதி அறிகுறிகள்" : "Transparent signals from local pattern checks"}</p></div><span className="warning-count">{result.warnings.length}</span></div>
        {result.warnings.length ? <div className="warning-list">{result.warnings.map((warning) => <div className="warning-item" key={warning.id}><div className="warning-symbol"><TriangleAlert size={15} /></div><div><b>{ruleLabels[language][warning.id] || warning.id}</b><p>{ruleExplanations[language]?.[warning.id] || warning.explanation}</p></div><span>+{warning.points}</span></div>)}</div> : <div className="no-warning"><ShieldCheck size={18} /><p>{t.noWarnings}</p></div>}
      </section>
    </div>
    <div className="results-grid result-lower">
      <section className="panel highlight-panel"><div className="panel-heading"><div><h2>{t.flagged}</h2><p>{language === "ta" ? "வாக்கிய அளவிலான எச்சரிக்கை குறிப்பு" : "Sentence-level signal highlighting"}</p></div><Eye size={16} className="muted" /></div>
        <div className="message-preview">{result.sentences.map((sentence, index) => <span className={sentence.flagged ? "sentence-flagged" : ""} key={`${index}-${sentence.text}`}>{sentence.text} </span>)}</div>
      </section>
      <section className="recommendation-card"><div className="recommendation-icon"><HandCoins size={19} /></div><div className="eyebrow">{t.recommendation}</div><p>{advice}</p><div className="safety-reminder"><LockKeyhole size={14} />{t.warningActions}</div></section>
    </div>
  </>;
}

function HistoryPage({ t, history, language, navigate }) {
  return <><PageHeading eyebrow={language === "ta" ? "தனிப்பட்ட தரவு இல்லை" : "PRIVATE BY DESIGN"} title={t.historyTitle} description={t.historySub} action={<button className="button-primary" onClick={() => navigate("scanner")}><ScanLine size={16} />{t.scanNow}</button>} />
    <section className="panel history-panel">{history.length ? <div className="table-scroll"><table><thead><tr><th>{t.date}</th><th>{t.score}</th><th>{t.risk}</th><th>{t.signals}</th><th>{language === "ta" ? "மொழி" : "Language"}</th></tr></thead><tbody>{history.map((item) => <tr key={item.id}><td><div className="table-date"><Clock3 size={14} />{new Date(item.createdAt).toLocaleString(language === "ta" ? "ta-IN" : "en-US", { dateStyle: "medium", timeStyle: "short" })}</div></td><td><span className="table-score" style={{ color: riskColors[item.risk] }}>{item.score}<small>/100</small></span></td><td><span className={`risk-badge ${item.risk}`}>{riskName(item.risk, language)}</span></td><td>{item.warnings.length ? <span className="signal-count"><TriangleAlert size={13} />{item.warnings.length}</span> : <span className="muted">{language === "ta" ? "இல்லை" : "None"}</span>}</td><td>{item.language === "ta" ? "தமிழ்" : "English"}</td></tr>)}</tbody></table></div> : <EmptyState text={t.noHistory} action={t.scanNow} onClick={() => navigate("scanner")} />}<div className="history-privacy"><Fingerprint size={15} /><span>{t.privacyNote}</span></div></section>
  </>;
}

function Learn({ t, language }) {
  const isTa = language === "ta";
  const [extraTips, setExtraTips] = useState([]);
  const [tipsError, setTipsError] = useState("");
  useEffect(() => {
    api("/api/safety-tips")
      .then(setExtraTips)
      .catch((error) => setTipsError(error.message));
  }, []);
  const cards = [
    { Icon: MessageSquareWarning, title: isTa ? "போலி கடன் செய்திகளை அடையாளம் காணுங்கள்" : "Spot a fake loan message", copy: isTa ? "உறுதி செய்யப்பட்ட கடன், ஆவணங்கள் தேவையில்லை, உடனடி ஒப்புதல் போன்ற வாக்குறுதிகளை கவனியுங்கள். உண்மையான கடன் வழங்குநர்கள் தகுதியைச் சரிபார்ப்பார்கள்." : "Watch for guaranteed approval, no-document promises, and instant disbursal claims. Legitimate lenders assess eligibility and disclose terms." },
    { Icon: Link2, title: isTa ? "சந்தேக இணைப்புகளை கவனியுங்கள்" : "Recognize suspicious links", copy: isTa ? "சுருக்கப்பட்ட இணைப்புகள், தவறான எழுத்துப்பிழை கொண்ட டொமைன்கள், IP முகவரிகள் ஆகியவற்றைத் திறக்க வேண்டாம். HTTPS இருப்பது மட்டும் பாதுகாப்பு உறுதி அல்ல." : "Avoid unexpected shortened URLs, misspelled domains, and raw IP addresses. HTTPS encrypts traffic but does not prove a site is legitimate." },
    { Icon: LockKeyhole, title: isTa ? "OTP மற்றும் PIN ரகசியமானவை" : "Keep OTPs and PINs secret", copy: isTa ? "உங்கள் வங்கி, OTP, PIN அல்லது கடவுச்சொல்லைக் கேட்காது. பகிர்ந்தால், உங்கள் பணத்தை பிறர் அணுகலாம்." : "Your bank will not ask you to disclose an OTP, PIN, or password. Sharing these can give someone access to your money." },
    { Icon: BadgeCheck, title: isTa ? "பாதுகாப்பான கடன் நடைமுறைகள்" : "Borrow safely", copy: isTa ? "கடன் வழங்குநரின் உரிமத்தைச் சரிபார்த்து, APR, கட்டணங்கள் மற்றும் திருப்பிச் செலுத்தும் நிபந்தனைகளைப் படியுங்கள். அதிகாரப்பூர்வ இணையதளத்தை நீங்களே தேடுங்கள்." : "Verify the lender's registration, read APR, fees and repayment terms, and find the official website independently before applying." },
  ];
  return <><PageHeading eyebrow={isTa ? "விழிப்புணர்வு" : "AWARENESS"} title={t.learnTitle} description={t.learnSub} action={<button className="button-secondary" onClick={() => document.getElementById("fraud-examples")?.scrollIntoView({ behavior: "smooth" })}><ArrowDownRight size={15} />{isTa ? "உதாரணங்கள்" : "See examples"}</button>} />
    <div className="learn-grid">{cards.map(({ Icon, title, copy }, index) => <article className="panel learn-card" key={title}><div className={`learn-icon learn-${index}`}><Icon size={20} /></div><span className="learn-index">0{index + 1}</span><h2>{title}</h2><p>{copy}</p></article>)}{extraTips.map((tip, index) => <article className="panel learn-card admin-tip-card" key={tip.id}><div className="learn-icon learn-3"><BadgeCheck size={20} /></div><span className="learn-index">LS</span><h2>{isTa ? tip.titleTa : tip.titleEn}</h2><p>{isTa ? tip.bodyTa : tip.bodyEn}</p></article>)}</div>
    {tipsError && <div className="inline-error"><TriangleAlert size={14} />{tipsError}</div>}
    <section className="panel example-guide" id="fraud-examples"><div className="panel-heading"><div><h2>{isTa ? "பொதுவான மோசடி எடுத்துக்காட்டுகள்" : "Common fraud examples"}</h2><p>{isTa ? "இந்த அறிகுறிகள் வந்தால் கவனமாக இருங்கள்" : "Pause when you see these patterns"}</p></div><TriangleAlert size={17} className="amber-text" /></div>
      <div className="fraud-example-list">{(isTa ? [
        ["முன்பணம் கேட்பது", "கடன் விடுவிக்க ₹500 கட்டுங்கள் என்ற கோரிக்கை."], ["OTP கேட்பது", "கடனைச் செயல்படுத்த உங்கள் OTP-ஐ அனுப்புங்கள் என்ற செய்தி."], ["உடனடி அழுத்தம்", "இப்போதே பணம் செலுத்தாவிட்டால் வாய்ப்பு ரத்து என மிரட்டல்."],
      ] : [
        ["Upfront payment", "Pay ₹500 to unlock or release your approved loan."], ["OTP request", "Send the OTP you just received to activate your loan."], ["Urgency pressure", "Pay right now or your approved offer will be cancelled."],
      ]).map(([title, copy]) => <div className="fraud-example" key={title}><div className="fraud-ex-icon"><TriangleAlert size={15} /></div><div><b>{title}</b><p>{copy}</p></div></div>)}</div>
    </section>
    <div className="learn-quiz-callout"><div className="quiz-call-icon"><CircleHelp size={20} /></div><div><b>{isTa ? "நீங்கள் தயாரா?" : "Ready to test your instincts?"}</b><p>{isTa ? "குறுகிய வினாடி வினாவை முயற்சிக்கவும்." : "Try the quick quiz and reinforce what you've learned."}</p></div><button className="button-primary" onClick={() => window.dispatchEvent(new CustomEvent("navigate-page", { detail: "quiz" }))}>{isTa ? "வினாடி வினா" : "Take the quiz"}<ArrowRight size={15} /></button></div>
  </>;
}

function Quiz({ t, language }) {
  const isTa = language === "ta";
  const [sourceQuestions, setSourceQuestions] = useState(null);
  const [questionError, setQuestionError] = useState("");
  const [savingResult, setSavingResult] = useState(false);
  const [saveError, setSaveError] = useState("");
  useEffect(() => {
    api("/api/quiz-questions")
      .then(setSourceQuestions)
      .catch((error) => {
        setQuestionError(error.message);
        setSourceQuestions(englishQuestions.map((question, index) => ({
          questionEn: question.q, answersEn: question.a,
          questionTa: tamilQuestions[index].q, answersTa: tamilQuestions[index].a,
          correctIndex: question.correct,
        })));
      });
  }, []);
  const questions = (sourceQuestions || []).map((question) => ({
    q: isTa ? question.questionTa : question.questionEn,
    a: isTa ? question.answersTa : question.answersEn,
    correct: question.correctIndex,
  }));
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const finished = index >= questions.length;
  const current = questions[index];
  const reset = () => { setIndex(0); setChoice(null); setChecked(false); setScore(0); };
  const check = () => { if (choice === null) return; if (choice === current.correct) setScore(score + 1); setChecked(true); };
  const next = async () => {
    if (index === questions.length - 1) {
      setSavingResult(true); setSaveError("");
      try { await api("/api/quiz-results", { method: "POST", body: JSON.stringify({ score, total: questions.length }) }); }
      catch (error) { setSaveError(error.message); }
      finally { setSavingResult(false); }
    }
    setIndex(index + 1); setChoice(null); setChecked(false);
  };
  if (!sourceQuestions) return <><PageHeading eyebrow={isTa ? "கற்றுக்கொண்டு பாதுகாப்பாக இருங்கள்" : "LEARN TO STAY SAFE"} title={t.quizTitle} description={t.quizSub} /><section className="panel quiz-panel"><div className="admin-loading"><LoaderCircle size={17} className="spin" />{t.loading}</div></section></>;
  if (!questions.length) return <><PageHeading eyebrow={isTa ? "கற்றுக்கொண்டு பாதுகாப்பாக இருங்கள்" : "LEARN TO STAY SAFE"} title={t.quizTitle} description={t.quizSub} /><section className="panel quiz-panel"><div className="empty-state"><div className="empty-icon"><CircleHelp size={20} /></div><p>{isTa ? "தற்போது செயலில் உள்ள கேள்விகள் இல்லை." : "There are no active questions right now."}</p></div></section></>;
  return <><PageHeading eyebrow={isTa ? "கற்றுக்கொண்டு பாதுகாப்பாக இருங்கள்" : "LEARN TO STAY SAFE"} title={t.quizTitle} description={t.quizSub} />
    <section className="panel quiz-panel">{questionError && <div className="inline-error"><TriangleAlert size={14} />{questionError}</div>}{finished ? <div className="quiz-finish"><div className="finish-icon"><ShieldCheck size={30} /></div><div className="eyebrow">{t.finish}</div><h2>{t.scoreLabel}: {score} / {questions.length}</h2><p>{isTa ? "சரிபார்த்து, பாதுகாப்பாக இருங்கள்." : "Keep checking, keep yourself safe."}</p>{saveError && <div className="inline-error"><TriangleAlert size={14} />{saveError}</div>}<button className="button-primary" onClick={reset}><ArrowUpRight size={15} />{t.restart}</button></div> : <>
      <div className="quiz-progress-head"><div><span className="eyebrow">{isTa ? "கேள்வி" : "QUESTION"} {index + 1} <span className="muted">/ {questions.length}</span></span><h2>{current.q}</h2></div><div className="quiz-count">{String(index + 1).padStart(2, "0")}<span>/{questions.length}</span></div></div>
      <div className="quiz-progress"><span style={{ width: `${((index + 1) / questions.length) * 100}%` }} /></div>
      <div className="quiz-options">{current.a.map((answer, answerIndex) => <button key={answer} className={`quiz-option ${choice === answerIndex ? "quiz-selected" : ""} ${checked && answerIndex === current.correct ? "quiz-correct" : ""} ${checked && choice === answerIndex && answerIndex !== current.correct ? "quiz-incorrect" : ""}`} onClick={() => !checked && setChoice(answerIndex)}><span className="option-letter">{["A", "B", "C"][answerIndex]}</span><span>{answer}</span>{checked && answerIndex === current.correct && <Check size={17} />}</button>)}</div>
      {checked && <div className={`quiz-feedback ${choice === current.correct ? "feedback-good" : "feedback-bad"}`}><b>{choice === current.correct ? t.correct : t.incorrect}</b><p>{current.a[current.correct]}</p></div>}
      <div className="quiz-footer"><span><LockKeyhole size={14} />{isTa ? "வினாடி வினா முடிவு உங்கள் பயனர் கணக்கில் சேமிக்கப்படும்." : "Quiz results are saved to your user account."}</span>{checked ? <button className="button-primary" onClick={next} disabled={savingResult}>{savingResult ? <LoaderCircle size={15} className="spin" /> : null}{index === questions.length - 1 ? t.finish : t.nextQuestion}<ArrowRight size={15} /></button> : <button className="button-primary" onClick={check} disabled={choice === null}>{t.checkAnswer}<ArrowRight size={15} /></button>}</div>
    </>}</section>
  </>;
}

function About({ t, language }) {
  const isTa = language === "ta";
  return <><PageHeading eyebrow="FIN07 · HACKDAY 2.0" title={t.aboutTitle} description={t.aboutSub} />
    <section className="about-hero panel"><div className="about-logo"><Logo /></div><div><div className="eyebrow">{isTa ? "கண்டறியப்பட்ட உள்ளூர் அறிகுறிகள்" : "DETECT BEFORE YOU TRUST."}</div><h2>{isTa ? "ஒரு கவனமான தருணம், பெரிய பாதுகாப்பு." : "A moment of caution can make a difference."}</h2><p>{isTa ? "LoanShield, கடன் தொடர்பான SMS மற்றும் WhatsApp செய்திகளில் பொதுவான மோசடி அறிகுறிகளை உள்ளூரில் சரிபார்க்க உதவுகிறது." : "LoanShield checks loan-related SMS and WhatsApp messages for common scam warning patterns, locally and transparently."}</p></div></section>
    <div className="about-grid"><section className="panel about-card"><div className="learn-icon learn-0"><Fingerprint size={20} /></div><h3>{isTa ? "தனியுரிமை முதலில்" : "Privacy-first by design"}</h3><p>{isTa ? "செய்தி உள்ளடக்கம் மூன்றாம் தரப்பு AI சேவைக்கு அனுப்பப்படாது. சேமிப்பு தேர்வு செய்தாலும் செய்தி உரை சேமிக்கப்படாது." : "Message content is never sent to third-party AI services. Even when you opt into history, the message text is not stored."}</p></section><section className="panel about-card"><div className="learn-icon learn-1"><Sparkles size={20} /></div><h3>{isTa ? "வெளிப்படையான விதிகள்" : "Explainable signals"}</h3><p>{isTa ? "மதிப்பெண் என்பது எச்சரிக்கை சொற்கள் மற்றும் இணைப்பு வடிவங்கள் அடிப்படையிலானது; பயிற்சி செய்யப்பட்ட ML என்று கூறவில்லை." : t.noModel}</p></section><section className="panel about-card"><div className="learn-icon learn-2"><Globe2 size={20} /></div><h3>{isTa ? "ஆங்கிலம் + தமிழ்" : "English + Tamil"}</h3><p>{isTa ? "தமிழ் மற்றும் ஆங்கில எச்சரிக்கை சொற்களை உள்ளூர் பகுப்பாய்வு கண்டறியும். Tanglish எச்சரிக்கைச் சொற்களும் ஆதரிக்கப்படுகின்றன." : "Local rules detect common English and Tamil warning phrases, including several commonly used Tanglish patterns."}</p></section></div>
    <div className="disclaimer"><Info size={16} /><p>{t.uncertainty} LoanShield is an awareness aid—not a guarantee, lender verification service, financial adviser, or substitute for reporting suspected fraud to appropriate authorities.</p></div>
    <div className="about-actions"><button className="button-primary" onClick={() => window.dispatchEvent(new CustomEvent("navigate-page", { detail: "scanner" }))}><ScanLine size={16} />{t.scanNow}<ArrowRight size={15} /></button><button className="button-secondary" onClick={() => window.dispatchEvent(new CustomEvent("navigate-page", { detail: "learn" }))}><BookOpen size={16} />{t.navLearn}</button></div>
  </>;
}

export default App;
