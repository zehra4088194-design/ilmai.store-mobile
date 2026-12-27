import test from "node:test";
import assert from "node:assert/strict";
import { previousPrice, categoryIcon } from "../src/display.ts";
test("Only compare an actual higher price in the selected currency", () => {
  const price = { currency: "PKR", amountMinor: 1234 };
  const old = { currency: "PKR", amountMinor: 1850 };
  assert.equal(previousPrice({ compareAtPrice: old }, price), old);
  for (const compareAtPrice of [
    undefined,
    price,
    { ...old, currency: "USD" },
    { ...old, amountMinor: 1200 },
  ]) {
    assert.equal(previousPrice({ compareAtPrice }, price), null);
  }
});
test("Categories always have an icon, including new seller categories", () => {
  assert.equal(categoryIcon("Watches"), "watch-outline");
  assert.equal(categoryIcon("STUDY NOTES"), "book-outline");
  assert.equal(categoryIcon("Custom"), "pricetag-outline");
});
