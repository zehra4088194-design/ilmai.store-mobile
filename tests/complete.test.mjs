import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  chosen,
  googleURL,
  afterGoogle,
  bridgeRequest,
  resumeShopping,
} from "../src/store.ts";
import staging from "../scripts/prepare-build.cjs";
test("Google login is bound to the original Store return state", () => {
  const state = "a".repeat(64);
  const redirect =
    "https://ilmai.store/auth/callback?next=/mobile/google/" + state;
  const auth =
    "https://testing.supabase.co/auth/v1/authorize?provider=google&code_challenge=x&redirect_to=" +
    encodeURIComponent(redirect);
  assert.equal(googleURL(auth, state), auth);
  for (const u of [
    auth.replace(state, "b".repeat(64)),
    auth + "&provider=google",
    auth + "&redirect_to=evil",
    auth.replace("testing", "name:pass@testing"),
    auth.replace(".co/", ".co:81/"),
  ])
    assert.throws(() => googleURL(u, state));
});
test("Google return preserves shopping, with role selection for new customers", () => {
  assert.equal(
    afterGoogle("/account", "/international/cj"),
    "/international/cj",
  );
  assert.equal(
    afterGoogle("/choose-account?redirect=/account", "/checkout"),
    "/choose-account?redirect=%2Fcheckout",
  );
  assert.equal(afterGoogle("/shopkeeper", "/login"), "/shopkeeper");
  assert.equal(
    afterGoogle("/account", "/account#wishlist"),
    "/account#wishlist",
  );
  for (const p of [
    "//evil",
    "/admin",
    "/auth/callback",
    "/login",
    "https://ilmai.store/",
  ])
    assert.equal(resumeShopping(p), "");
  assert.equal(bridgeRequest("/api/admin/cj", "POST"), false);
});
test("Sold-out default variant does not conceal available stock", () => {
  const sold = { id: "a", isDefault: true, inStock: false },
    b = { id: "b", inStock: true };
  assert.equal(chosen({ variants: [sold, b] }), b);
  assert.equal(chosen({ variants: [sold] }), sold);
});
test("One click uses the local mobile payload, excludes secrets and distinguishes releases", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-stage-"));
  t.after(() => fs.rmSync(tmp, { force: true, recursive: true }));
  const first = path.join(tmp, "first");
  const digest = staging.prepare(process.cwd(), first);
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.ok(fs.existsSync(path.join(first, "assets", "mark.png")));
  fs.writeFileSync(path.join(first, ".env.local"), "fake");
  fs.writeFileSync(path.join(first, "credentials.json"), "{}");
  const second = path.join(tmp, "second");
  assert.equal(staging.prepare(first, second), digest);
  assert.ok(!fs.existsSync(path.join(second, ".env.local")));
  assert.ok(!fs.existsSync(path.join(second, "credentials.json")));
  fs.appendFileSync(path.join(first, "App.tsx"), "\n");
  assert.notEqual(staging.prepare(first, path.join(tmp, "third")), digest);
});
