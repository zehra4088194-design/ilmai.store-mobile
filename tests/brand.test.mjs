import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("The Android launcher, adaptive foreground and splash use the packaged Store artwork", () => {
  const { expo } = JSON.parse(readFileSync("app.json", "utf8"));
  const splash = expo.plugins.find((p) => p[0] === "expo-splash-screen")[1];
  for (const [path, size] of [
    [expo.icon, 1024],
    [expo.android.adaptiveIcon.foregroundImage, 1024],
    [splash.image, 512],
  ]) {
    const png = readFileSync(path);
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  assert.notEqual(expo.icon, expo.android.adaptiveIcon.foregroundImage);
  assert.equal(splash.image, "./assets/mark.png");
});
