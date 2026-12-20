import test from "node:test";
import assert from "node:assert/strict";
import { analyzeMessage, inspectUrl } from "../server/detector.js";

test("scores English loan scam warning combinations in the high band", () => {
  const result = analyzeMessage("URGENT! Guaranteed loan approval. No documents needed. Pay a processing fee and send your OTP: https://bit.ly/claim");
  assert.equal(result.risk, "high");
  assert.ok(result.score >= 60 && result.score <= 100);
  assert.deepEqual(new Set(result.warnings.map((item) => item.id)), new Set(["guaranteed", "no_docs", "advance_fee", "urgency", "credentials", "short_url"]));
  assert.equal(result.sentences[0].flagged, true);
});

test("detects Tamil and mixed-language warning phrases", () => {
  const tamil = analyzeMessage("உடனடி கடன் கிடைக்கும். ஆவணங்கள் தேவையில்லை. முன்பணம் செலுத்துங்கள். OTP அனுப்புங்கள்.");
  assert.equal(tamil.language, "ta");
  assert.equal(tamil.risk, "high");
  assert.deepEqual(new Set(tamil.warnings.map((item) => item.id)), new Set(["unverified", "no_docs", "advance_fee", "credentials", "urgency"]));

  const tanglish = analyzeMessage("Loan approval confirm, OTP share pannunga now");
  assert.ok(tanglish.warnings.some((item) => item.id === "credentials"));
});

test("does not mistake a safety reminder for a credential request", () => {
  const result = analyzeMessage("Your loan application was received. Never share your OTP or PIN.");
  assert.equal(result.risk, "low");
  assert.equal(result.warnings.some((item) => item.id === "credentials"), false);
});

test("inspects URL patterns without fetching the URL", () => {
  assert.ok(inspectUrl("http://192.168.1.1/verify").warnings.includes("http"));
  assert.ok(inspectUrl("https://tinyurl.com/credit").warnings.includes("short_url"));
  assert.equal(inspectUrl("https://bank.example.com/apply").valid, true);
  assert.equal(inspectUrl("not a url").valid, false);
});

test("returns only analysis metadata and never stores or returns private message fields", () => {
  const result = analyzeMessage("Apply at https://bank.example.com for a loan.");
  assert.equal(Object.hasOwn(result, "message"), false);
  assert.equal(Object.hasOwn(result, "originalText"), false);
  assert.equal(result.messageLength, "Apply at https://bank.example.com for a loan.".length);
});
