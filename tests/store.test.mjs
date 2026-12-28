import test from "node:test";
import assert from "node:assert/strict";
import {
  amount,
  catalogPath,
  storeURL,
  readCallback,
  googleURL,
  bridgeRequest,
  relaySource,
  cashEligible,
  photo,
  chosen,
} from "../src/store.ts";
import build from "../scripts/build-android.cjs";
test("Prices use minor units and quantity", () => {
  assert.equal(
    amount({ currency: "PKR", amountMinor: 149990 }, 2),
    "PKR 2,999.8",
  );
});
test("Search, sorting and category survive pagination", () => {
  const u = new URL(
    catalogPath(
      { search: "  class 9 & 10  ", categorySlug: "books", sort: "price_asc" },
      3,
    ),
    "https://ilmai.store",
  );
  assert.deepEqual(Object.fromEntries(u.searchParams), {
    search: "class 9 & 10",
    categorySlug: "books",
    sort: "price_asc",
    page: "3",
    pageSize: "20",
  });
});
test("Store origins only", () => {
  assert.ok(storeURL("https://ilmai.store/login"));
  for (const s of [
    "https://ilmai.store.test",
    "http://ilmai.store/",
    "https://ilmai.store@external.test/",
    "file:///x",
    "javascript:alert(0)",
  ])
    assert.equal(storeURL(s), false);
});
test("Only the expected Google return and state are accepted", () => {
  const state = "b".repeat(64),
    code = "abcd-1234-abc-123",
    url = "ilmaistore://auth/finish?code=" + code + "&state=" + state;
  assert.equal(readCallback(url, state), code);
  for (const x of [
    url.replace("auth", "other"),
    url + "&code=aaa",
    url.replace(state, "a".repeat(64)),
    url + "&error=cancelled",
    url + "&state=" + state,
  ])
    assert.throws(() => readCallback(x, state));
});
test("Google URL must use HTTPS, PKCE and the Store callback", () => {
  const u =
    "https://test.supabase.co/auth/v1/authorize?provider=google&code_challenge=pkce&redirect_to=" +
    encodeURIComponent(
      "https://ilmai.store/auth/callback?next=/mobile/google/state",
    );
  assert.equal(googleURL(u), u);
  for (const p of [
    u.replace("https:", "http:"),
    u.replace("supabase.co", "evil.co"),
    u.replace("code_challenge", "none"),
    u.replace("ilmai.store", "evil.example"),
  ])
    assert.throws(() => googleURL(p));
});
test("Session requests restricted to the Store API", () => {
  assert.ok(bridgeRequest("/api/cart", "PATCH"));
  assert.ok(bridgeRequest("/api/mobile", "POST"));
  for (const p of [
    "/api/admin",
    "/api/cart\n",
    "/api/cart/../admin",
    "//evil.test",
    "https://evil.test",
  ])
    assert.equal(bridgeRequest(p, "POST"), false);
  assert.equal(bridgeRequest("/api/orders", "DELETE"), false);
});
test("COD only for eligible PKR goods", () => {
  const line = { productType: "book", unitPrice: { currency: "PKR" } },
    c = { subtotal: { currency: "PKR" }, items: [line] };
  assert.ok(cashEligible(c));
  for (const items of [
    [],
    [{ ...line, productType: "digital" }],
    [{ ...line, unitPrice: { currency: "USD" } }],
  ])
    assert.ok(!cashEligible({ ...c, items }));
});
test("Primary photo and default variant", () => {
  const p = {
    media: [{ url: "http://bad" }, { url: "/hero.png", isPrimary: true }],
    variants: [{ id: 1 }, { id: 2, isDefault: true }],
  };
  assert.equal(photo(p), "https://ilmai.store/hero.png");
  assert.equal(chosen(p).id, 2);
});
test("Build chooses the personal Expo account and completed HTTPS artifact", () => {
  assert.equal(
    build.owner({
      status: "signed-in",
      actor: { displayName: "me" },
      accounts: [{ name: "other" }, { name: "me" }],
    }),
    "me",
  );
  assert.throws(() => build.owner({ status: "signed-out" }));
  assert.equal(
    build.artifact([
      { status: "FINISHED", platform: "ANDROID", distribution: "STORE", buildProfile: "production", appIdentifier: "store.ilmai.mobile", artifacts: { buildUrl: "https://expo.dev/a.aab" } },
    ]),
    "https://expo.dev/a.aab",
  );
  assert.throws(() => build.artifact([{ status: "ERRORED" }]));
});

test("WebView messages accept Android origin and iOS document URL only", () => {
  for (const source of [
    "https://ilmai.store",
    "https://ilmai.store/",
    "https://ilmai.store/api/mobile",
  ]) {
    assert.equal(relaySource(source), true);
    assert.equal(storeURL(source), true);
  }
  for (const source of [
    "https://ilmai.store/login",
    "https://ilmai.store/api/mobile?ref=2",
    "https://ilmai.store.evil.example",
    "http://ilmai.store",
    "https://ilmai.store@evil.example",
    "about:blank",
    "",
  ]) {
    assert.equal(relaySource(source), false);
  }
});
