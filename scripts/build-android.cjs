// Invoked by Build-Store.cmd from a fresh pinned copy of the application.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const { join, dirname } = require("node:path");
const { homedir } = require("node:os");
const { pipeline } = require("node:stream/promises");
const { createHash } = require("node:crypto");
const { setTimeout: sleep } = require("node:timers/promises");
const cliVersion = "28.5.0";
const settings = {
  ...process.env,
  EAS_NO_VCS: "1",
  EXPO_NO_TELEMETRY: "1",
  EAS_PROJECT_ROOT: join(__dirname, ".."),
};
const tools = join(
  process.env.LOCALAPPDATA || homedir(),
  "IlmAI Store",
  "tools-" + cliVersion,
);
const eas = join(tools, "node_modules", "eas-cli", "bin", "run");
const npm = join(
  dirname(process.execPath),
  "node_modules",
  "npm",
  "bin",
  "npm-cli.js",
);
function run(file, args, { capture = false, allowFailure = false } = {}) {
  const response = spawnSync(process.execPath, [file, ...args], {
    encoding: "utf8",
    env: settings,
    stdio: capture ? ["inherit", "pipe", "inherit"] : "inherit",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (response.error) throw response.error;
  if (response.status !== 0 && !allowFailure)
    throw Error(args[0] + " failed. See the message above.");
  if (capture) {
    try {
      return JSON.parse(response.stdout);
    } catch {
      throw Error("Could not read Expo " + args[0] + " result.");
    }
  }
}
function owner(data) {
  if (data?.status !== "signed-in")
    throw Error("Sign in to Expo before building.");
  const accounts = data.accounts.map((x) => x.name);
  if (accounts.includes(data.actor.displayName)) return data.actor.displayName;
  if (accounts.length === 1) return accounts[0];
  throw Error(
    "Multiple organisations and no personal account found. Choose your Expo owner in app.json.",
  );
}
function artifact(builds) {
  const b = Array.isArray(builds) ? builds[0] : builds;
  const url = b?.artifacts?.applicationArchiveUrl || b?.artifacts?.buildUrl;
  if (b?.status !== "FINISHED" || !url || new URL(url).protocol !== "https:")
    throw Error("No completed APK found. Check your Expo dashboard.");
  return url;
}
async function download(url, file) {
  const res = await fetch(url, { signal: AbortSignal.timeout(900000) });
  if (!res.ok || !res.body || !res.url.startsWith("https:"))
    throw Error("APK download failed. Use the build link above.");
  const tmp = file + "." + process.pid + ".part";
  try {
    await pipeline(res.body, fs.createWriteStream(tmp, { flags: "wx" }));
    const h = fs.openSync(tmp, "r"),
      prefix = Buffer.alloc(4);
    try {
      fs.readSync(h, prefix, 0, 4, 0);
    } finally {
      fs.closeSync(h);
    }
    if (
      prefix.toString("hex") !== "504b0304" ||
      fs.statSync(tmp).size < 1000000
    )
      throw Error("Invalid APK archive.");
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}
async function main() {
  process.chdir(join(__dirname, ".."));
  console.log("[2/6] Installing the app and Expo tools...");
  fs.mkdirSync(tools, { recursive: true });
  run(npm, ["ci", "--include=dev", "--no-audit", "--no-fund"]);
  run(npm, [
    "install",
    "--prefix",
    tools,
    "--no-audit",
    "--no-fund",
    "eas-cli@" + cliVersion,
  ]);
  console.log("[3/6] Checking the app...");
  run(npm, ["run", "typecheck"]);
  run(npm, ["test"]);
  console.log(
    "[4/6] Checking Expo login. Complete sign-in in the browser if prompted.",
  );
  let data = run(eas, ["whoami", "--json"], {
    capture: true,
    allowFailure: true,
  });
  if (process.argv[2] === "--check") {
    if (!["signed-in", "signed-out"].includes(data.status))
      throw Error("Cannot check Expo login.");
    console.log("Windows setup passed. Stopping before any Expo account changes.");
    return;
  }
  if (data.status === "signed-out") {
    run(eas, ["login", "--browser"]);
    data = run(eas, ["whoami", "--json"], { capture: true });
  }
  const account = owner(data);
  console.log("Linking @" + account + "/ilmai-store-mobile");
  run(eas, ["init", "--non-interactive", "--account", account, "--no-icon"]);
  console.log(
    "[5/6] Building an internal Android APK with Expo. Keep this window open.",
  );
  const revision = process.env.ILMAI_STORE_REVISION;
  if (!/^[a-f0-9]{40}$/.test(revision))
    throw Error(
      "Use the official Windows launcher from the mobile repository.",
    );
  const project = JSON.parse(fs.readFileSync("app.json", "utf8")).expo.extra
    ?.eas?.projectId;
  if (!project)
    throw Error("Expo project is not linked. Check the login above.");
  const key = createHash("sha256")
    .update(JSON.stringify([account, project, revision]))
    .digest("hex");
  const state = join(dirname(tools), "build-" + key + ".json");
  const file = await getApk({
    state,
    directory: join(homedir(), "Downloads"),
    start: () =>
      run(
        eas,
        [
          "build",
          "--profile",
          "preview",
          "--platform",
          "android",
          "--non-interactive",
          "--no-wait",
          "--json",
        ],
        { capture: true },
      )[0],
    view: (id) => run(eas, ["build:view", id, "--json"], { capture: true }),
  });
  console.log("Saved " + file);
  if (process.platform === "win32")
    spawnSync("explorer.exe", ["/select,", file]);
}
function digest(file) {
  const hash = createHash("sha256");
  const fd = fs.openSync(file, "r");
  const buffer = Buffer.alloc(1024 * 1024);
  try {
    let length;
    while ((length = fs.readSync(fd, buffer, 0, buffer.length, null)))
      hash.update(buffer.subarray(0, length));
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}
function saveState(file, data) {
  fs.writeFileSync(file + ".new", JSON.stringify(data), "utf8");
  fs.renameSync(file + ".new", file);
}
async function getApk({
  state,
  directory,
  start,
  view,
  save = download,
  wait = sleep,
}) {
  let record = fs.existsSync(state)
    ? JSON.parse(fs.readFileSync(state, "utf8"))
    : null;
  if (!record) {
    const submitted = start();
    if (!submitted?.id)
      throw Error(
        "No build ID returned. Check your Expo dashboard before retrying.",
      );
    record = { id: submitted.id };
    saveState(state, record);
  }
  const { id } = record;
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw Error("Invalid Expo build ID.");
  const file = join(directory, "IlmAI-Store-" + id + ".apk");
  if (record.sha256 && fs.existsSync(file) && digest(file) === record.sha256) {
    console.log("Found the verified APK for this revision.");
    return file;
  }
  console.log("Expo build " + id);
  let failures = 0;
  for (;;) {
    let b;
    try {
      b = view(id);
      failures = 0;
    } catch (e) {
      if (++failures > 4)
        throw Error(
          "Could not reach Expo. Reopen the launcher to resume this build.",
        );
      console.log("Expo status temporarily unavailable. Retrying...");
      await wait(20000);
      continue;
    }
    if (b?.id !== id)
      throw Error("Unexpected Expo response. Reopen the launcher.");
    console.log("Build status " + b.status);
    if (b.status === "FINISHED") {
      const url = artifact(b);
      console.log("[6/6] Downloading the completed APK...");
      fs.mkdirSync(directory, { recursive: true });
      await save(url, file);
      saveState(state, { id, sha256: digest(file) });
      return file;
    }
    if (["CANCELED", "ERRORED"].includes(b.status)) {
      fs.unlinkSync(state);
      throw Error(
        "Expo build " + b.status + ". Review its logs before starting another.",
      );
    }
    if (
      !["NEW", "IN_QUEUE", "IN_PROGRESS", "PENDING_CANCEL"].includes(b.status)
    )
      throw Error("Unknown build status. Check the Expo dashboard.");
    await wait(30000);
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error("Build stopped. " + e.message);
    process.exitCode = 1;
  });
module.exports = { owner, artifact, getApk };
