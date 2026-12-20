import test from "node:test";
import assert from "node:assert/strict";
import { authenticate, createSessionToken, registerUser } from "../server/auth.js";

test("user registration stores a hash and never grants a requested admin role", async () => {
  const email = `auth-test-${Date.now()}@example.test`;
  const result = await registerUser({
    displayName: "Privacy Tester",
    email,
    password: "A-long-test-password-2026",
    role: "admin",
  });

  assert.equal(result.account.role, "user");
  assert.equal(result.account.email, email);
  assert.equal(Object.hasOwn(result.account, "passwordHash"), false);
  assert.ok(createSessionToken(result.account).length > 40);
  assert.equal((await authenticate(email, "A-long-test-password-2026", "user")).id, result.account.id);
  assert.equal(await authenticate(email, "incorrect-password", "user"), null);
});

test("registration rejects duplicate user emails", async () => {
  const email = `duplicate-${Date.now()}@example.test`;
  await registerUser({ displayName: "First User", email, password: "A-long-test-password-2026" });
  const duplicate = await registerUser({ displayName: "Second User", email, password: "A-different-long-password" });
  assert.equal(duplicate.error, "An account with that email already exists.");
});
