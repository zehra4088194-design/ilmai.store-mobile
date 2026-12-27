import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import launcher from "../scripts/build-android.cjs";

const id = "30000000-0000-4000-8000-000000000001";
function scenario(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ilmai-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let starts = 0;
  const state = path.join(dir, "build.json");
  return {
    directory: dir,
    state,
    wait: async () => {},
    start: () => {
      assert.equal(++starts, 1);
      return { id };
    },
    view: () => ({
      id,
      status: "FINISHED",
      artifacts: { buildUrl: "https://example.test/android.apk" },
    }),
    save: async (_, file) => fs.writeFileSync(file, "mock download"),
  };
}
test("Network outage and relaunch resume the original Expo build", async (t) => {
  const args = scenario(t);
  await assert.rejects(
    launcher.getApk({
      ...args,
      view: () => {
        throw Error("offline");
      },
    }),
    /resume/,
  );
  assert.deepEqual(JSON.parse(fs.readFileSync(args.state)), { id });
  const file = await launcher.getApk(args);
  assert.ok(fs.existsSync(file));
  assert.equal(
    await launcher.getApk({
      ...args,
      view: () => assert.fail("unnecessary cloud call"),
    }),
    file,
  );
});
test("Interrupted APK transfer resumes without resubmitting the build", async (t) => {
  const args = scenario(t);
  await assert.rejects(
    launcher.getApk({
      ...args,
      save: () => {
        throw Error("dropped");
      },
    }),
    /dropped/,
  );
  const path = await launcher.getApk(args);
  fs.writeFileSync(path, "partial");
  await launcher.getApk(args);
  assert.equal(fs.readFileSync(path, "utf8"), "mock download");
});
test("Only terminal failures clear saved state", async (t) => {
  const args = scenario(t);
  let n = 0;
  await assert.rejects(
    launcher.getApk({
      ...args,
      view: () => ({
        id,
        status: ["NEW", "IN_QUEUE", "IN_PROGRESS", "ERRORED"][n++],
      }),
    }),
    /ERRORED/,
  );
  assert.equal(fs.existsSync(args.state), false);
});
