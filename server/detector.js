const rules = [
  {
    id: "guaranteed",
    points: 24,
    pattern: /guaranteed\s+(?:loan|approval)|உறுதி(?:யான)?\s*(?:கடன்|ஒப்புதல்)|கண்டிப்பாக\s*கடன்|100%\s*(?:approval|அப்ரூவல்)/iu,
  },
  {
    id: "no_docs",
    points: 18,
    pattern: /no\s*(?:documents?|paperwork)|without\s*(?:any\s*)?(?:documents?|paperwork)|ஆவணங்கள்?\s*(?:தேவையில்லை|இல்லை)|டாக்குமெண்ட்ஸ்?\s*(?:வேண்டாம்|தேவையில்லை)/iu,
  },
  {
    id: "advance_fee",
    points: 30,
    pattern: /(?:advance|upfront|processing|release|insurance)\s*(?:fee|payment|charge)|pay\s*(?:first|now|₹)|முன்பணம்\s*(?:செலுத்துங்கள்|கட்டுங்கள்|கேட்கிறோம்)|முதலில்\s*(?:பணம்|கட்டணம்)|செயலாக்கக்?\s*கட்டணம்/iu,
  },
  {
    id: "urgency",
    points: 16,
    pattern: /urgent(?:ly)?|immediately|limited\s*time|act\s*now|today\s*only|உடனடி(?:யாக)?|இப்போதே|இன்றே\s*மட்டும்|அவசரம்/iu,
  },
  {
    id: "credentials",
    points: 38,
    pattern: /\b(?:share|send|tell|enter)\s*(?:your\s*)?(?:otp|pin|password)\b|otp\s*(?:share|send|தேவை|அனுப்புங்கள்)|(?:பின்|கடவுச்சொல்)\s*(?:அனுப்புங்கள்|பகிருங்கள்)|OTP\s*அனுப்புங்கள்|(?:otp|pin|password)\s*(?:share|send)\s*(?:pannu(?:nga)?|pan(?:nu|unga))/iu,
  },
  {
    id: "interest_free",
    points: 18,
    pattern: /(?:zero|0|no)\s*interest|interest[\s-]*free|வட்டி\s*இல்லா(?:மல்)?|வட்டியில்லா\s*கடன்/iu,
  },
  {
    id: "unverified",
    points: 12,
    pattern: /(?:instant|easy)\s*loan\s*(?:without|no)\s*(?:checks?|verification)|(?:rbi|government)\s*approved\s*(?:loan|lender)|உடனடி\s*கடன்\s*கிடைக்கும்|சரிபார்ப்பு\s*இல்லாமல்\s*கடன்/iu,
  },
  {
    id: "short_url",
    points: 18,
    pattern: /https?:\/\/(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|rb\.gy|shorturl\.at)\//iu,
  },
];

const warningText = {
  guaranteed: "Guaranteed approval claims are difficult to verify and can be used to pressure borrowers.",
  no_docs: "A promise of credit with no checks or documents may be misleading; legitimate lenders assess eligibility.",
  advance_fee: "Upfront fees before a loan is disbursed are a common loan-scam warning sign.",
  urgency: "Urgency can pressure you to act before checking the lender and loan terms.",
  credentials: "Never share an OTP, PIN, or password. A lender should not ask for your banking secrets.",
  interest_free: "An unusually generous interest-free promise may hide fees or be an impersonation attempt.",
  unverified: "A claim of instant, pre-approved, or official lending needs independent verification.",
  short_url: "Shortened links hide their destination. Do not open them unless you can independently verify the sender.",
  http: "This link uses HTTP, which does not encrypt the connection. HTTPS alone still does not prove a site is safe.",
  ip_host: "A link using a raw IP address instead of a recognizable domain deserves extra caution.",
  lookalike: "The domain contains unusual wording or a lender-like term; check it against the lender's official site.",
  suspicious_domain: "This domain contains a pattern often used in temporary or deceptive links; verify it independently.",
};

const shorteners = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "cutt.ly", "is.gd", "rb.gy", "shorturl.at"]);
const lenderTerms = /loan|bank|credit|finance|lender|pay|cash|emi/i;

function matchesRule(rule, text) {
  if (rule.id === "credentials" && /(?:never|don't|do not|not)\s+(?:share|send|give|reveal).{0,35}\b(?:otp|pin|password)\b/i.test(text)) return false;
  return rule.pattern.test(text);
}

export function inspectUrl(raw) {
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { url: raw, valid: false, warnings: [], safe: false };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const warnings = [];
  if (url.protocol === "http:") warnings.push("http");
  if (shorteners.has(host)) warnings.push("short_url");
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) warnings.push("ip_host");
  if (/[0-9-]{3,}|[a-z0-9]+-[a-z0-9]+/i.test(host) && lenderTerms.test(host)) warnings.push("lookalike");
  if (/\.(?:xyz|top|click|loan|work|buzz)$/i.test(host) || /verify|secure-login|claim-loan/i.test(host)) warnings.push("suspicious_domain");
  return { url: `${url.protocol}//${url.host}${url.pathname}`, host, valid: true, warnings: [...new Set(warnings)], safe: warnings.length === 0 };
}

export function analyzeMessage(text, requestedLanguage = "auto") {
  const found = [];
  for (const rule of rules) {
    if (matchesRule(rule, text)) found.push({ id: rule.id, points: rule.points, explanation: warningText[rule.id] });
  }
  const urls = [...new Set(text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/giu) || [])]
    .map((item) => inspectUrl(item.replace(/[),.!?]+$/, "")));
  const linkWarnings = [...new Set(urls.flatMap((item) => item.warnings))];
  for (const id of linkWarnings) {
    if (!found.some((item) => item.id === id)) found.push({ id, points: id === "short_url" ? 18 : 12, explanation: warningText[id] });
  }
  const score = Math.min(100, found.reduce((sum, item) => sum + item.points, 0));
  const risk = score >= 60 ? "high" : score >= 30 ? "medium" : "low";
  const tamil = /[\u0B80-\u0BFF]/u.test(text);
  const language = requestedLanguage === "auto" ? (tamil ? "ta" : "en") : requestedLanguage;
  const sentences = text.split(/(?<=[.!?।])\s+/u).filter(Boolean).map((sentence) => ({
    text: sentence,
    flagged: found.some((item) => {
      const rule = rules.find((entry) => entry.id === item.id);
      return (rule && matchesRule(rule, sentence)) || (item.id === "short_url" && /https?:\/\/\S+/i.test(sentence));
    }),
  }));
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    score,
    risk,
    language,
    warnings: found.map(({ id, points, explanation }) => ({ id, points, explanation })),
    urls,
    sentences,
    recommendation: risk === "high" ? "stop_verify_report" : risk === "medium" ? "verify_sender_terms" : "stay_cautious",
    createdAt: new Date().toISOString(),
    messageLength: text.length,
  };
}

export { warningText };
