import "dotenv/config";
import cookieParser from "cookie-parser";
import express from "express";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import { analyzeMessage, inspectUrl } from "./detector.js";
import {
  authenticate, bootstrapAdmin, clearSessionCookieOptions,
  createSessionToken, isValidEmail, listUsers, normalizeEmail, registeredUserCount,
  registerUser, requireAuth, requireRole, sessionCookieName, sessionCookieOptions,
  setUserActive,
} from "./auth.js";
import {
  createQuizQuestion, createSafetyTip,
  deleteQuizQuestion, deleteSafetyTip, getQuizQuestions, listQuizResults,
  listSafetyTips, saveQuizResult, seedDefaultQuestions,
} from "./content.js";

const app = express();
const port = Number(process.env.PORT) || 3001;
const memoryHistory = new Map();
const sessionScans = [];
const sessionStats = { total: 0, high: 0, medium: 0, low: 0 };
const persistedSessionStats = { total: 0, high: 0, medium: 0, low: 0 };
const userSessionStats = new Map();
const persistedUserSessionStats = new Map();
const requestWindows = new Map();

app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use("/api", (req, res, next) => {
  const now = Date.now();
  const key = req.ip;
  const window = requestWindows.get(key);
  if (!window || now - window.startedAt > 60_000) {
    requestWindows.set(key, { startedAt: now, count: 1 });
    return next();
  }
  if (window.count >= 60) return res.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
  window.count += 1;
  next();
});

const scanSchema = new mongoose.Schema({
  scanId: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  score: { type: Number, required: true },
  risk: { type: String, required: true },
  language: { type: String, required: true },
  warningIds: [String],
  messageLength: Number,
  createdAt: { type: Date, required: true },
}, { versionKey: false });
const Scan = mongoose.models.Scan || mongoose.model("Scan", scanSchema, "scans");

function freshStats() {
  return { total: 0, high: 0, medium: 0, low: 0 };
}
function getStats(map, key) {
  if (!map.has(key)) map.set(key, freshStats());
  return map.get(key);
}
function addScanCounts(target, amount) {
  target.total += amount.total;
  target.high += amount.high;
  target.medium += amount.medium;
  target.low += amount.low;
}
function mergeStats(saved, session, persistedSession) {
  return {
    total: saved.total + session.total - persistedSession.total,
    high: saved.high + session.high - persistedSession.high,
    medium: saved.medium + session.medium - persistedSession.medium,
    low: saved.low + session.low - persistedSession.low,
  };
}
function setSessionCookie(res, account) {
  res.cookie(sessionCookieName, createSessionToken(account), sessionCookieOptions());
}
function userHistory(userId) {
  if (!memoryHistory.has(userId)) memoryHistory.set(userId, []);
  return memoryHistory.get(userId);
}

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { displayName, email, password } = req.body || {};
    if (typeof displayName !== "string" || displayName.trim().length < 2 || displayName.trim().length > 60) {
      return res.status(400).json({ error: "Name must be between 2 and 60 characters." });
    }
    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) return res.status(400).json({ error: "Enter a valid email address." });
    if (typeof password !== "string" || password.length < 10 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "Password must be at least 10 characters and no more than 72 UTF-8 bytes." });
    }
    const result = await registerUser({ displayName: displayName.trim(), email: normalizedEmail, password });
    if (result.error) return res.status(409).json({ error: result.error });
    setSessionCookie(res, result.account);
    res.status(201).json({ account: result.account });
  } catch (error) { next(error); }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "Enter your email and password." });
    }
    const account = await authenticate(email, password, "user");
    if (!account) return res.status(401).json({ error: "Email or password is incorrect." });
    setSessionCookie(res, account);
    res.json({ account });
  } catch (error) { next(error); }
});

app.post("/api/auth/admin-login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const adminConfigured = process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD;
    if (!adminConfigured && mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: "Admin sign-in is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD on the server." });
    }
    if (typeof email !== "string" || typeof password !== "string" || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "Enter your administrator email and password." });
    }
    const account = await authenticate(email, password, "admin");
    if (!account) return res.status(401).json({ error: "Administrator email or password is incorrect." });
    setSessionCookie(res, account);
    res.json({ account });
  } catch (error) { next(error); }
});

app.get("/api/auth/me", requireAuth, (req, res) => res.json({ account: req.account }));
app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie(sessionCookieName, clearSessionCookieOptions());
  res.json({ ok: true });
});

app.get("/api/health", (_req, res) => res.json({
  status: "ok",
  database: mongoose.connection.readyState === 1 ? "connected" : "local-memory",
}));

app.post("/api/scan", requireAuth, requireRole("user"), async (req, res, next) => {
  try {
    const { message, language = "auto", saveHistory = false } = req.body || {};
    if (typeof message !== "string" || message.trim().length < 3) return res.status(400).json({ error: "Enter a message with at least 3 characters." });
    if (message.length > 5000) return res.status(413).json({ error: "Messages must be 5,000 characters or fewer." });
    if (!["auto", "en", "ta"].includes(language)) return res.status(400).json({ error: "Language must be auto, en, or ta." });
    if (typeof saveHistory !== "boolean") return res.status(400).json({ error: "History consent must be true or false." });

    const result = analyzeMessage(message.trim(), language);
    const summary = {
      id: result.id, score: result.score, risk: result.risk, language: result.language,
      warnings: result.warnings.map(({ id }) => id), createdAt: result.createdAt,
    };
    let persisted = false;
    if (saveHistory && mongoose.connection.readyState === 1) {
      await Scan.create({
        scanId: result.id, userId: req.account.id, score: result.score,
        risk: result.risk, language: result.language, warningIds: summary.warnings,
        messageLength: result.messageLength, createdAt: result.createdAt,
      });
      persisted = true;
      persistedSessionStats.total += 1;
      persistedSessionStats[result.risk] += 1;
      const savedUserStats = getStats(persistedUserSessionStats, req.account.id);
      savedUserStats.total += 1;
      savedUserStats[result.risk] += 1;
    } else if (saveHistory) {
      const history = userHistory(req.account.id);
      history.unshift(summary);
      if (history.length > 100) history.pop();
    }

    sessionStats.total += 1;
    sessionStats[result.risk] += 1;
    const accountStats = getStats(userSessionStats, req.account.id);
    accountStats.total += 1;
    accountStats[result.risk] += 1;
    sessionScans.unshift({ risk: result.risk, createdAt: result.createdAt, persisted });
    if (sessionScans.length > 5000) sessionScans.pop();
    res.json(result);
  } catch (error) { next(error); }
});

app.post("/api/link-check", requireAuth, requireRole("user"), (req, res) => {
  const { url } = req.body || {};
  if (typeof url !== "string" || url.trim().length < 3 || url.length > 2048) return res.status(400).json({ error: "Enter a URL between 3 and 2,048 characters." });
  const result = inspectUrl(url.trim());
  if (!result.valid) return res.status(400).json({ error: "That does not look like a valid URL." });
  res.json(result);
});

app.get("/api/history", requireAuth, requireRole("user"), async (req, res, next) => {
  try {
    const local = userHistory(req.account.id);
    if (mongoose.connection.readyState === 1) {
      const saved = await Scan.find({ userId: req.account.id }).sort({ createdAt: -1 }).limit(50).lean();
      const summaries = saved.map((item) => ({
        id: item.scanId, score: item.score, risk: item.risk, language: item.language,
        warnings: item.warningIds, createdAt: item.createdAt,
      }));
      const ids = new Set(summaries.map((item) => item.id));
      return res.json([...local.filter((item) => !ids.has(item.id)), ...summaries].slice(0, 50));
    }
    res.json(local.slice(0, 50));
  } catch (error) { next(error); }
});

app.get("/api/statistics", requireAuth, requireRole("user"), async (req, res, next) => {
  try {
    const userStats = getStats(userSessionStats, req.account.id);
    if (mongoose.connection.readyState === 1) {
      const groups = await Scan.aggregate([
        { $match: { userId: req.account.id } },
        { $group: { _id: "$risk", count: { $sum: 1 } } },
      ]);
      const saved = freshStats();
      for (const group of groups) {
        saved.total += group.count;
        if (Object.hasOwn(saved, group._id)) saved[group._id] = group.count;
      }
      return res.json(mergeStats(saved, userStats, getStats(persistedUserSessionStats, req.account.id)));
    }
    res.json(userStats);
  } catch (error) { next(error); }
});

app.get("/api/safety-tips", requireAuth, requireRole("user"), async (_req, res, next) => {
  try { res.json(await listSafetyTips()); }
  catch (error) { next(error); }
});

app.get("/api/quiz-questions", requireAuth, requireRole("user"), async (_req, res, next) => {
  try { res.json(await getQuizQuestions()); }
  catch (error) { next(error); }
});

app.get("/api/quiz-results", requireAuth, requireRole("user"), async (req, res, next) => {
  try { res.json(await listQuizResults(req.account.id)); }
  catch (error) { next(error); }
});

app.post("/api/quiz-results", requireAuth, requireRole("user"), async (req, res, next) => {
  try {
    const { score, total } = req.body || {};
    if (!Number.isInteger(score) || !Number.isInteger(total) || total < 1 || total > 100 || score < 0 || score > total) {
      return res.status(400).json({ error: "Quiz score must be valid and no greater than the question count." });
    }
    res.status(201).json(await saveQuizResult(req.account.id, score, total));
  } catch (error) { next(error); }
});

app.get("/api/admin/statistics", requireAuth, requireRole("admin"), async (_req, res, next) => {
  try {
    let saved = freshStats();
    let trends = [];
    if (mongoose.connection.readyState === 1) {
      const groups = await Scan.aggregate([{ $group: { _id: "$risk", count: { $sum: 1 } } }]);
      for (const group of groups) {
        saved.total += group.count;
        if (Object.hasOwn(saved, group._id)) saved[group._id] = group.count;
      }
      trends = await Scan.aggregate([
        { $group: { _id: { month: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, risk: "$risk" }, count: { $sum: 1 } } },
        { $sort: { "_id.month": 1 } },
        { $project: { _id: 0, month: "$_id.month", risk: "$_id.risk", count: 1 } },
      ]);
    }
    const counts = mongoose.connection.readyState === 1
      ? mergeStats(saved, sessionStats, persistedSessionStats)
      : sessionStats;
    const monthly = new Map(trends.map((row) => [`${row.month}-${row.risk}`, row.count]));
    for (const item of sessionScans.filter((scan) => !scan.persisted)) {
      const month = item.createdAt.slice(0, 7);
      const key = `${month}-${item.risk}`;
      monthly.set(key, (monthly.get(key) || 0) + 1);
    }
    return res.json({
      ...counts,
      users: await registeredUserCount(),
      trends: [...monthly.entries()].map(([key, count]) => {
        const [month, risk] = key.split(/-(?=[^-]+$)/u);
        return { month, risk, count };
      }).sort((a, b) => a.month.localeCompare(b.month)),
    });
  } catch (error) { next(error); }
});

app.get("/api/admin/users", requireAuth, requireRole("admin"), async (_req, res, next) => {
  try { res.json(await listUsers()); }
  catch (error) { next(error); }
});

app.patch("/api/admin/users/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    if (typeof req.body?.active !== "boolean") return res.status(400).json({ error: "Set active to true or false." });
    const user = await setUserActive(req.params.id, req.body.active);
    if (!user) return res.status(404).json({ error: "User account was not found." });
    res.json(user);
  } catch (error) { next(error); }
});

app.get("/api/admin/safety-tips", requireAuth, requireRole("admin"), async (_req, res, next) => {
  try { res.json(await listSafetyTips()); }
  catch (error) { next(error); }
});

app.post("/api/admin/safety-tips", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const { titleEn, bodyEn, titleTa, bodyTa } = req.body || {};
    const fields = [titleEn, bodyEn, titleTa, bodyTa];
    if (fields.some((value) => typeof value !== "string" || !value.trim())
      || titleEn.length > 100 || titleTa.length > 100 || bodyEn.length > 500 || bodyTa.length > 500) {
      return res.status(400).json({ error: "Provide English and Tamil titles (max 100 characters) and descriptions (max 500 characters)." });
    }
    res.status(201).json(await createSafetyTip({ titleEn: titleEn.trim(), bodyEn: bodyEn.trim(), titleTa: titleTa.trim(), bodyTa: bodyTa.trim() }));
  } catch (error) { next(error); }
});

app.delete("/api/admin/safety-tips/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    if (!await deleteSafetyTip(req.params.id)) return res.status(404).json({ error: "Safety tip was not found." });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get("/api/admin/quiz-questions", requireAuth, requireRole("admin"), async (_req, res, next) => {
  try { res.json(await getQuizQuestions(true)); }
  catch (error) { next(error); }
});

app.post("/api/admin/quiz-questions", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const { questionEn, answersEn, questionTa, answersTa, correctIndex } = req.body || {};
    if (typeof questionEn !== "string" || questionEn.trim().length < 10 || questionEn.length > 300
      || typeof questionTa !== "string" || questionTa.trim().length < 5 || questionTa.length > 300
      || !Array.isArray(answersEn) || !Array.isArray(answersTa) || answersEn.length !== 3 || answersTa.length !== 3
      || [...answersEn, ...answersTa].some((answer) => typeof answer !== "string" || !answer.trim() || answer.length > 200)
      || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 2) {
      return res.status(400).json({ error: "Provide English and Tamil questions, three answers per language, and a valid correct answer index." });
    }
    const question = await createQuizQuestion({
      questionEn: questionEn.trim(), answersEn: answersEn.map((answer) => answer.trim()),
      questionTa: questionTa.trim(), answersTa: answersTa.map((answer) => answer.trim()), correctIndex,
    });
    res.status(201).json(question);
  } catch (error) { next(error); }
});

app.delete("/api/admin/quiz-questions/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    if (!await deleteQuizQuestion(req.params.id)) return res.status(404).json({ error: "Quiz question was not found." });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

const distPath = fileURLToPath(new URL("../dist/", import.meta.url));
app.use(express.static(distPath));
app.get("*", (_req, res, next) => {
  res.sendFile(fileURLToPath(new URL("../dist/index.html", import.meta.url)), (error) => {
    if (error) next();
  });
});

app.use((error, _req, res, _next) => {
  console.error("API error:", error.name || "UnknownError");
  res.status(500).json({ error: "The request could not be completed. Please try again." });
});

app.listen(port, () => console.log(`LoanShield API listening on http://localhost:${port}`));

bootstrapAdmin().catch((error) => {
  console.error("Admin bootstrap failed:", error.name || "UnknownError");
});

if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
      await bootstrapAdmin();
      await seedDefaultQuestions();
      console.log("MongoDB connected; users and opted-in scan summaries are persisted.");
    })
    .catch((error) => {
      console.error("MongoDB unavailable; using local-memory mode:", error.name || "ConnectionError");
    });
}
