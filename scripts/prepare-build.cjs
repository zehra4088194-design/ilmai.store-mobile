// Build only the mobile sources from this release. Never include web server files,
// environment files, repository metadata or developer credentials in EAS uploads.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
function prepare(source, destination) {
  const hash = crypto.createHash("sha256");
  const files = [
    "App.tsx",
    "index.ts",
    "app.json",
    "eas.json",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    ".easignore",
  ];
  const include = {
    src: /\.(ts|tsx)$/,
    scripts: /\.cjs$/,
    tests: /\.test\.mjs$/,
    assets: /\.(png|webp|jpg|jpeg|ttf|otf)$/,
  };
  for (const [dir, pattern] of Object.entries(include)) {
    const folder = path.join(source, dir);
    if (!fs.lstatSync(folder).isDirectory())
      throw Error("Unexpected folder: " + dir);
    for (const name of fs.readdirSync(folder).sort()) {
      if (pattern.test(name) && !name.startsWith("."))
        files.push(dir + "/" + name);
    }
  }
  fs.mkdirSync(destination);
  for (const name of files) {
    const file = path.join(source, name);
    if (!fs.lstatSync(file).isFile()) throw Error("Check mobile file " + name);
    const bytes = fs.readFileSync(file);
    hash.update(JSON.stringify([name, bytes.length])).update(bytes);
    const target = path.join(destination, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes, { flag: "wx" });
  }
  return hash.digest("hex");
}
if (require.main === module) {
  const dir = path.join(process.argv[2], "app");
  const revision = prepare(path.join(__dirname, ".."), dir);
  process.stdout.write(revision);
}
module.exports = { prepare };
