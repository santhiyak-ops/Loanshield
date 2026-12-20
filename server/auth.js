import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  displayName: { type: String, required: true, trim: true, maxlength: 60 },
  passwordHash: { type: String, required: true },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });

const adminSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  displayName: { type: String, required: true, default: "LoanShield Administrator" },
  passwordHash: { type: String, required: true },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });

export const User = mongoose.models.User || mongoose.model("User", userSchema, "users");
export const Admin = mongoose.models.Admin || mongoose.model("Admin", adminSchema, "admins");

const memoryUsers = new Map();
const memoryAdmins = new Map();
const inMemory = { user: memoryUsers, admin: memoryAdmins };
const configuredSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && (!configuredSecret || configuredSecret.length < 32)) {
  throw new Error("JWT_SECRET must be set to at least 32 characters in production.");
}
if (configuredSecret && configuredSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters.");
}
const jwtSecret = configuredSecret || randomBytes(48).toString("hex");
const bcryptRounds = 12;
const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString("hex"), bcryptRounds);

function collectionFor(role) {
  return role === "admin" ? Admin : User;
}

function normalizeAccount(account, role) {
  if (!account) return null;
  return {
    id: String(account._id || account.id),
    email: account.email,
    displayName: account.displayName,
    active: account.active !== false,
    role,
    createdAt: account.createdAt || new Date(),
  };
}

async function findByEmail(role, email) {
  if (mongoose.connection.readyState === 1) {
    const stored = await collectionFor(role).findOne({ email }).lean();
    if (stored) return stored;
  }
  return inMemory[role].get(email) || null;
}

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export async function registerUser({ email, password, displayName }) {
  const normalizedEmail = normalizeEmail(email);
  const existing = await findByEmail("user", normalizedEmail);
  if (existing) return { error: "An account with that email already exists." };

  const account = {
    email: normalizedEmail,
    displayName: displayName.trim(),
    passwordHash: await bcrypt.hash(password, bcryptRounds),
    active: true,
    createdAt: new Date(),
  };
  if (mongoose.connection.readyState === 1) {
    try {
      const created = await User.create(account);
      return { account: normalizeAccount(created, "user") };
    } catch (error) {
      if (error.code === 11000) return { error: "An account with that email already exists." };
      throw error;
    }
  }
  account._id = randomUUID();
  memoryUsers.set(normalizedEmail, account);
  return { account: normalizeAccount(account, "user") };
}

export async function authenticate(email, password, role) {
  const normalizedEmail = normalizeEmail(email);
  const account = await findByEmail(role, normalizedEmail);
  const hash = account?.passwordHash || await dummyPasswordHash;
  const matches = await bcrypt.compare(password, hash);
  if (!account || account.active === false || !matches) return null;
  return normalizeAccount(account, role);
}

export function createSessionToken(account) {
  return jwt.sign({ role: account.role }, jwtSecret, {
    subject: account.id,
    expiresIn: "8h",
    issuer: "loanshield",
    audience: "loanshield-app",
  });
}

export const sessionCookieName = "loanshield_session";
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000,
  };
}

export function clearSessionCookieOptions() {
  const { maxAge, ...options } = sessionCookieOptions();
  return options;
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[sessionCookieName];
    if (!token) return res.status(401).json({ error: "Sign in to continue." });
    const claims = jwt.verify(token, jwtSecret, { issuer: "loanshield", audience: "loanshield-app" });
    if (!["user", "admin"].includes(claims.role) || !claims.sub) {
      return res.status(401).json({ error: "Your session is invalid. Sign in again." });
    }
    let account = null;
    if (mongoose.connection.readyState === 1) {
      account = await collectionFor(claims.role).findById(claims.sub).lean();
    }
    if (!account) {
      account = [...inMemory[claims.role].values()].find((item) => String(item._id || item.id) === claims.sub) || null;
    }
    if (!account || account.active === false) {
      res.clearCookie(sessionCookieName, clearSessionCookieOptions());
      return res.status(401).json({ error: "This account is unavailable. Sign in again or contact an administrator." });
    }
    req.account = normalizeAccount(account, claims.role);
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      res.clearCookie(sessionCookieName, clearSessionCookieOptions());
      return res.status(401).json({ error: "Your session has expired. Sign in again." });
    }
    next(error);
  }
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.account?.role !== role) return res.status(403).json({ error: "You do not have permission to access this resource." });
    next();
  };
}

export async function bootstrapAdmin() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) return;
  if (!isValidEmail(email) || typeof password !== "string" || password.length < 14 || Buffer.byteLength(password, "utf8") > 72) {
    console.error("Admin bootstrap skipped: configure a valid ADMIN_EMAIL and an ADMIN_PASSWORD of 14–72 UTF-8 bytes.");
    return;
  }
  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  if (mongoose.connection.readyState === 1) {
    await Admin.updateOne(
      { email },
      { $set: { passwordHash, displayName: "LoanShield Administrator", active: true } },
      { upsert: true },
    );
    console.log("Bootstrap admin is ready.");
    return;
  }
  const prior = memoryAdmins.get(email);
  if (!prior) {
    memoryAdmins.set(email, {
      _id: randomUUID(), email, passwordHash,
      displayName: "LoanShield Administrator", active: true, createdAt: new Date(),
    });
  }
  console.log("Bootstrap admin is ready in local-memory mode.");
}

export async function listUsers() {
  if (mongoose.connection.readyState === 1) {
    const users = await User.find().select("email displayName active createdAt").sort({ createdAt: -1 }).lean();
    const accounts = users.map((user) => normalizeAccount(user, "user"));
    const emails = new Set(accounts.map((account) => account.email));
    const localOnly = [...memoryUsers.values()]
      .filter((user) => !emails.has(user.email))
      .map((user) => normalizeAccount(user, "user"));
    return [...accounts, ...localOnly].sort((a, b) => b.createdAt - a.createdAt);
  }
  return [...memoryUsers.values()].map((user) => normalizeAccount(user, "user")).sort((a, b) => b.createdAt - a.createdAt);
}

export async function setUserActive(userId, active) {
  if (mongoose.connection.readyState === 1) {
    if (mongoose.isValidObjectId(userId)) {
      const user = await User.findByIdAndUpdate(userId, { $set: { active } }, { new: true })
        .select("email displayName active createdAt").lean();
      if (user) return normalizeAccount(user, "user");
    }
  }
  const user = [...memoryUsers.values()].find((item) => String(item._id || item.id) === userId);
  if (!user) return null;
  user.active = active;
  return normalizeAccount(user, "user");
}

export async function registeredUserCount() {
  if (mongoose.connection.readyState === 1) {
    const storedCount = await User.countDocuments();
    const storedEmails = new Set((await User.find().select("email").lean()).map((user) => user.email));
    return storedCount + [...memoryUsers.keys()].filter((email) => !storedEmails.has(email)).length;
  }
  return memoryUsers.size;
}
