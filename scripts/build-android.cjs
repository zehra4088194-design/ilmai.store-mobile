// Invoked by Build-Store.cmd from a fresh pinned copy of the application.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const { join, dirname } = require("node:path");
const { homedir } = require("node:os");
const { pipeline } = require("node:stream/promises");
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
  const tmp = file + ".part";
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
  run(npm, ["ci", "--no-audit", "--no-fund"]);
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
  const build = run(
    eas,
    [
      "build",
      "--profile",
      "preview",
      "--platform",
      "android",
      "--non-interactive",
      "--wait",
      "--json",
    ],
    { capture: true },
  );
  const url = artifact(build);
  console.log("[6/6] Downloading the APK...");
  const dir = join(homedir(), "Downloads");
  fs.mkdirSync(dir, { recursive: true });
  const file = join(dir, "IlmAI-Store-" + Date.now() + ".apk");
  await download(url, file);
  console.log("Saved " + file);
  if (process.platform === "win32")
    spawnSync("explorer.exe", ["/select,", file]);
}
if (require.main === module)
  main().catch((e) => {
    console.error("Build stopped. " + e.message);
    process.exitCode = 1;
  });
module.exports = { owner, artifact };
