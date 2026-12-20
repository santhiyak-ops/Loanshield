import { useState } from "react";
import { ArrowRight, Fingerprint, LoaderCircle, LockKeyhole, Shield, ShieldAlert, UserRound, UserRoundPlus } from "lucide-react";

async function submitAuth(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Authentication failed.");
  return data.account;
}

const copy = {
  en: {
    tagline: "Detect Before You Trust.", kicker: "FIN07 · PROTECT YOUR NEXT DECISION",
    userLogin: "User sign in", register: "Create account", adminLogin: "Admin sign in",
    welcome: "Welcome back", userWelcome: "Your private safety workspace is ready.",
    registerTitle: "Create your account", registerText: "Create a user account to access private scan history and safety tools.",
    adminTitle: "Administrator access", adminText: "Restricted to the administrator account configured by the server.",
    name: "Full name", email: "Email address", password: "Password", namePlaceholder: "Your name",
    emailPlaceholder: "you@example.com", passwordPlaceholder: "At least 10 characters",
    adminPasswordPlaceholder: "Administrator password", signIn: "Sign in securely", create: "Create account",
    switchUser: "Back to user sign in", privacy: "Your messages are never saved. Scan summaries are kept only with your consent.",
    adminHint: "No public administrator registration. Ask your system administrator for access.",
    errorRequired: "Complete every required field.", secure: "Protected session", private: "Private by design",
    adminTab: "Admin portal", usersTab: "User portal",
  },
  ta: {
    tagline: "நம்பும் முன் சரிபாருங்கள்.", kicker: "FIN07 · பாதுகாப்பான முடிவெடுப்பு",
    userLogin: "பயனர் உள்நுழைவு", register: "கணக்கு உருவாக்கு", adminLogin: "நிர்வாக உள்நுழைவு",
    welcome: "மீண்டும் வருக", userWelcome: "உங்கள் தனிப்பட்ட பாதுகாப்புப் பணியிடம் தயார்.",
    registerTitle: "கணக்கை உருவாக்குங்கள்", registerText: "தனிப்பட்ட வரலாறு மற்றும் பாதுகாப்பு அம்சங்களைப் பயன்படுத்த பயனர் கணக்கை உருவாக்கவும்.",
    adminTitle: "நிர்வாக அணுகல்", adminText: "சேவையகத்தில் அமைக்கப்பட்ட நிர்வாகக் கணக்கிற்கு மட்டும்.",
    name: "முழுப் பெயர்", email: "மின்னஞ்சல் முகவரி", password: "கடவுச்சொல்", namePlaceholder: "உங்கள் பெயர்",
    emailPlaceholder: "you@example.com", passwordPlaceholder: "குறைந்தது 10 எழுத்துகள்",
    adminPasswordPlaceholder: "நிர்வாகக் கடவுச்சொல்", signIn: "பாதுகாப்பாக உள்நுழை", create: "கணக்கு உருவாக்கு",
    switchUser: "பயனர் உள்நுழைவுக்குத் திரும்பு", privacy: "செய்திகள் சேமிக்கப்படாது. உங்கள் ஒப்புதலுடன் மட்டுமே சுருக்கம் சேமிக்கப்படும்.",
    adminHint: "நிர்வாகப் பதிவு பொதுமக்களுக்கு இல்லை. அணுகலுக்கு நிர்வாகியைத் தொடர்புகொள்ளவும்.",
    errorRequired: "தேவையான அனைத்து விவரங்களையும் உள்ளிடவும்.", secure: "பாதுகாக்கப்பட்ட அமர்வு", private: "தனியுரிமை முதலில்",
    adminTab: "நிர்வாகம்", usersTab: "பயனர்",
  },
};

export default function AuthScreen({ onAuthenticated }) {
  const [language, setLanguage] = useState("en");
  const [mode, setMode] = useState("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const t = copy[language];
  const isRegister = mode === "register";
  const isAdmin = mode === "admin";

  const changeMode = (next) => {
    setMode(next);
    setError("");
    setPassword("");
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password || (isRegister && !displayName.trim())) {
      setError(t.errorRequired);
      return;
    }
    setLoading(true);
    try {
      const path = isRegister ? "/api/auth/register" : isAdmin ? "/api/auth/admin-login" : "/api/auth/login";
      const account = await submitAuth(path, { displayName, email, password });
      onAuthenticated(account);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return <main className="auth-page">
    <div className="auth-topbar">
      <a className="auth-brand" href="/" aria-label="LoanShield">
        <span className="auth-logo"><Shield size={23} /><LockKeyhole size={9} /></span>
        <span><b>LoanShield</b><small>{t.tagline}</small></span>
      </a>
      <div className="auth-lang">
        <button className={language === "en" ? "selected" : ""} onClick={() => setLanguage("en")}>EN</button>
        <span />
        <button className={language === "ta" ? "selected" : ""} onClick={() => setLanguage("ta")}>தமிழ்</button>
      </div>
    </div>
    <div className="auth-layout">
      <section className="auth-pitch">
        <div className="auth-eyebrow"><span />{t.kicker}</div>
        <h1>{language === "ta" ? "கடன் செய்தியை நம்பும் முன் சரிபாருங்கள்." : "Detect before you trust."}</h1>
        <p>{language === "ta" ? "உள்ளூர் விதி அடிப்படையிலான பகுப்பாய்வு. உங்கள் செய்தி வெளிப்புற AI சேவைக்கு அனுப்பப்படாது." : "Transparent local analysis for loan messages and suspicious links. Your message is never forwarded to an external AI service."}</p>
        <div className="auth-value-list">
          <div><Fingerprint size={16} /><span>{t.private}</span></div>
          <div><LockKeyhole size={16} /><span>{t.secure}</span></div>
          <div><ShieldAlert size={16} /><span>{language === "ta" ? "விளக்கக்கூடிய எச்சரிக்கை அறிகுறிகள்" : "Explainable warning signals"}</span></div>
        </div>
        <div className="auth-pitch-art"><div className="auth-orbit" /><div className="auth-pitch-shield"><Shield size={46} /><LockKeyhole size={17} /></div><div className="auth-orbit-dot" /></div>
      </section>
      <section className="auth-card">
        <div className="auth-switcher">
          <button className={!isAdmin ? "active" : ""} onClick={() => changeMode("login")}><UserRound size={14} />{t.usersTab}</button>
          <button className={isAdmin ? "active" : ""} onClick={() => changeMode("admin")}><Shield size={14} />{t.adminTab}</button>
        </div>
        <div className="auth-card-heading">
          <div className="auth-card-icon">{isAdmin ? <Shield size={20} /> : isRegister ? <UserRoundPlus size={20} /> : <Fingerprint size={20} />}</div>
          <div className="auth-kicker">{isAdmin ? t.adminTab : isRegister ? t.register : t.usersTab}</div>
          <h2>{isAdmin ? t.adminTitle : isRegister ? t.registerTitle : t.welcome}</h2>
          <p>{isAdmin ? t.adminText : isRegister ? t.registerText : t.userWelcome}</p>
        </div>
        {!isAdmin && <div className="auth-mode-tabs">
          <button className={!isRegister ? "current" : ""} onClick={() => changeMode("login")}>{t.userLogin}</button>
          <button className={isRegister ? "current" : ""} onClick={() => changeMode("register")}><UserRoundPlus size={13} />{t.register}</button>
        </div>}
        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && <label>{t.name}<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoComplete="name" maxLength={60} placeholder={t.namePlaceholder} required /></label>}
          <label>{t.email}<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" maxLength={254} placeholder={t.emailPlaceholder} required /></label>
          <label>{t.password}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isRegister ? "new-password" : "current-password"} minLength={isRegister ? 10 : undefined} maxLength={72} placeholder={isAdmin ? t.adminPasswordPlaceholder : t.passwordPlaceholder} required /></label>
          {error && <div className="auth-error"><ShieldAlert size={15} />{error}</div>}
          <button className="button-primary auth-submit" disabled={loading}>{loading ? <><LoaderCircle size={16} className="spin" />{language === "ta" ? "சரிபார்க்கிறது…" : "Please wait…"}</> : <>{isRegister ? t.create : t.signIn}<ArrowRight size={16} /></>}</button>
        </form>
        {isAdmin ? <p className="auth-admin-hint"><LockKeyhole size={13} />{t.adminHint}</p> : <p className="auth-privacy-note"><Fingerprint size={14} />{t.privacy}</p>}
      </section>
    </div>
    <footer className="auth-footer"><span>LoanShield · {t.tagline}</span><span>{language === "ta" ? "உங்கள் தனியுரிமை முக்கியம்" : "Your privacy matters"}</span></footer>
  </main>;
}
