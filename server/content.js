import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { englishQuestions, tamilQuestions } from "../src/data.js";

const safetyTipSchema = new mongoose.Schema({
  titleEn: { type: String, required: true, maxlength: 100 },
  bodyEn: { type: String, required: true, maxlength: 500 },
  titleTa: { type: String, required: true, maxlength: 100 },
  bodyTa: { type: String, required: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { versionKey: false });

const quizQuestionSchema = new mongoose.Schema({
  sourceId: { type: String, unique: true, sparse: true },
  questionEn: { type: String, required: true, maxlength: 300 },
  answersEn: { type: [String], required: true },
  questionTa: { type: String, required: true, maxlength: 300 },
  answersTa: { type: [String], required: true },
  correctIndex: { type: Number, required: true, min: 0, max: 2 },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });

const quizResultSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  score: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 1 },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });

export const SafetyTip = mongoose.models.SafetyTip || mongoose.model("SafetyTip", safetyTipSchema, "safetyTips");
export const QuizQuestion = mongoose.models.QuizQuestion || mongoose.model("QuizQuestion", quizQuestionSchema, "quizQuestions");
export const QuizResult = mongoose.models.QuizResult || mongoose.model("QuizResult", quizResultSchema, "quizResults");

const defaultQuestions = englishQuestions.map((question, index) => ({
  sourceId: `builtin-${index + 1}`,
  questionEn: question.q,
  answersEn: question.a,
  questionTa: tamilQuestions[index].q,
  answersTa: tamilQuestions[index].a,
  correctIndex: question.correct,
  active: true,
  createdAt: new Date(0),
}));
const memoryTips = [];
const memoryQuestions = defaultQuestions.map((item) => ({ ...item }));
const memoryResults = [];

function publicQuestion(question) {
  return {
    id: question.sourceId || String(question._id || question.id),
    questionEn: question.questionEn,
    answersEn: question.answersEn,
    questionTa: question.questionTa,
    answersTa: question.answersTa,
    correctIndex: question.correctIndex,
  };
}

function publicTip(tip) {
  return {
    id: String(tip._id || tip.id),
    titleEn: tip.titleEn,
    bodyEn: tip.bodyEn,
    titleTa: tip.titleTa,
    bodyTa: tip.bodyTa,
    createdAt: tip.createdAt,
  };
}

export async function seedDefaultQuestions() {
  if (mongoose.connection.readyState !== 1) return;
  for (const question of defaultQuestions) {
    const { sourceId, ...fields } = question;
    await QuizQuestion.updateOne(
      { sourceId },
      { $setOnInsert: { ...fields, sourceId } },
      { upsert: true },
    );
  }
}

export async function getQuizQuestions(includeInactive = false) {
  if (mongoose.connection.readyState === 1) {
    const filter = includeInactive ? {} : { active: true };
    const questions = await QuizQuestion.find(filter).sort({ createdAt: 1 }).lean();
    if (questions.length) return questions.map(publicQuestion);
    if (!includeInactive && !await QuizQuestion.exists({})) return defaultQuestions.map(publicQuestion);
    return [];
  }
  return memoryQuestions.filter((item) => includeInactive || item.active).map(publicQuestion);
}

export async function createQuizQuestion(question) {
  if (mongoose.connection.readyState === 1) {
    const created = await QuizQuestion.create({ ...question, active: true });
    return publicQuestion(created);
  }
  const created = { ...question, id: randomUUID(), active: true, createdAt: new Date() };
  memoryQuestions.push(created);
  return publicQuestion(created);
}

export async function deleteQuizQuestion(id) {
  if (mongoose.connection.readyState === 1) {
    const builtIn = await QuizQuestion.findOne({ sourceId: id });
    if (builtIn) {
      builtIn.active = false;
      await builtIn.save();
      return true;
    }
    if (!mongoose.isValidObjectId(id)) return false;
    const result = await QuizQuestion.deleteOne({ _id: id });
    return result.deletedCount > 0;
  }
  const index = memoryQuestions.findIndex((item) => item.sourceId === id || item.id === id);
  if (index < 0) return false;
  memoryQuestions.splice(index, 1);
  return true;
}

export async function listSafetyTips() {
  if (mongoose.connection.readyState === 1) {
    const tips = await SafetyTip.find().sort({ createdAt: -1 }).lean();
    return tips.map(publicTip);
  }
  return memoryTips.map(publicTip);
}

export async function createSafetyTip(tip) {
  if (mongoose.connection.readyState === 1) return publicTip(await SafetyTip.create(tip));
  const created = { ...tip, id: randomUUID(), createdAt: new Date(), updatedAt: new Date() };
  memoryTips.unshift(created);
  return publicTip(created);
}

export async function deleteSafetyTip(id) {
  if (mongoose.connection.readyState === 1) {
    if (!mongoose.isValidObjectId(id)) return false;
    const result = await SafetyTip.deleteOne({ _id: id });
    return result.deletedCount > 0;
  }
  const index = memoryTips.findIndex((tip) => tip.id === id);
  if (index < 0) return false;
  memoryTips.splice(index, 1);
  return true;
}

export async function saveQuizResult(userId, score, total) {
  const result = { userId, score, total, createdAt: new Date() };
  if (mongoose.connection.readyState === 1) {
    const saved = await QuizResult.create(result);
    return { id: String(saved._id), score, total, createdAt: saved.createdAt };
  }
  const saved = { ...result, id: randomUUID() };
  memoryResults.unshift(saved);
  return { id: saved.id, score, total, createdAt: saved.createdAt };
}

export async function listQuizResults(userId) {
  if (mongoose.connection.readyState === 1) {
    const results = await QuizResult.find({ userId }).sort({ createdAt: -1 }).limit(50).lean();
    return results.map(({ _id, score, total, createdAt }) => ({ id: String(_id), score, total, createdAt }));
  }
  return memoryResults.filter((item) => item.userId === userId).slice(0, 50)
    .map(({ id, score, total, createdAt }) => ({ id, score, total, createdAt }));
}
