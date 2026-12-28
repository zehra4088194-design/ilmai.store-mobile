// Verify the downloaded JAR signature and the bundle contents before publishing
// the file to Downloads. The upload certificate is usually self-signed.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const JSZip = require("jszip");

function checkCms(signature, sf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ilmai-signature-"));
  try {
    fs.writeFileSync(path.join(dir, "signature.der"), signature);
    fs.writeFileSync(path.join(dir, "signer.sf"), sf);
    const opts = { cwd: dir, windowsHide: true, timeout: 60000, maxBuffer: 16 * 1024 * 1024 };
    if (process.platform === "win32") {
      const ps = [
        "$ErrorActionPreference='Stop'",
        "Add-Type -AssemblyName System.Security",
        "$sig=[IO.File]::ReadAllBytes((Join-Path $pwd 'signature.der'))",
        "$data=[IO.File]::ReadAllBytes((Join-Path $pwd 'signer.sf'))",
        "$cms=[System.Security.Cryptography.Pkcs.SignedCms]::new()",
        "$cms.Decode($sig)",
        "if ($cms.ContentInfo.Content.Length -eq 0) {" +
          "$info=[System.Security.Cryptography.Pkcs.ContentInfo]::new($data);" +
          "$cms=[System.Security.Cryptography.Pkcs.SignedCms]::new($info,$true);$cms.Decode($sig)" +
        "} elseif ([Convert]::ToBase64String($cms.ContentInfo.Content) -cne [Convert]::ToBase64String($data)) {throw 'Signature file mismatch'}",
        "if ($cms.SignerInfos.Count -lt 1) {throw 'Missing bundle signer'}",
        "$cms.CheckSignature($true)",
        "[Console]::Write([Convert]::ToBase64String($cms.SignerInfos[0].Certificate.RawData))"
      ].join("; ");
      const out = execFileSync("powershell.exe", ["-NoProfile","-NonInteractive","-Command",ps], opts);
      return new crypto.X509Certificate(Buffer.from(out.toString().trim(), "base64"));
    }
    const args = ["cms","-verify","-binary","-inform","DER","-in","signature.der",
      "-noverify","-signer","certificate.pem","-out","verified.sf"];
    try {
      execFileSync("openssl",args,{...opts,stdio:"ignore"});
    } catch {
      execFileSync("openssl",[...args,"-content","signer.sf"],opts);
    }
    if (!fs.readFileSync(path.join(dir,"verified.sf")).equals(sf))
      throw Error("Signature file mismatch.");
    return new crypto.X509Certificate(fs.readFileSync(path.join(dir,"certificate.pem")));
  } finally {
    fs.rmSync(dir, {force:true,recursive:true});
  }
}

function sections(bytes) {
  return bytes.toString("utf8").replace(/\r?\n /g,"").trimEnd().split(/\r?\n\r?\n/).map(section =>
    Object.fromEntries(section.split(/\r?\n/).map(line=>{
      const pos=line.indexOf(": ");
      if(pos<=0)throw Error("Invalid bundle manifest.");
      return [line.slice(0,pos),line.slice(pos+2)];
    })));
}
function checkDigest(fields, key, bytes) {
  for (const bits of [512,384,256]) {
    const expected=fields["SHA-"+bits+"-"+key];
    if (!expected) continue;
    if (crypto.createHash("sha"+bits).update(bytes).digest("base64")===expected) return;
    break;
  }
  throw Error("Invalid or missing signed bundle digest.");
}
async function verifyBundle(bytes) {
  const zip=await JSZip.loadAsync(bytes);
  const read=async name=>{
    const entry=zip.file(name);
    if(!entry)throw Error("Not a signed Android App Bundle. Missing "+name);
    return entry.async("nodebuffer");
  };
  for(const name of ["BundleConfig.pb","base/manifest/AndroidManifest.xml","base/dex/classes.dex"])
    if (!zip.file(name))throw Error("Not an Android App Bundle. Missing "+name);
  const signers=zip.file(/^META-INF\/[^/]+\.(RSA|EC|DSA)$/i);
  if(signers.length!==1)throw Error("Expected a single Android upload signature.");
  const sig=signers[0].name;
  const sfName=sig.replace(/\.[^.]+$/,".SF");
  const sf=await read(sfName);
  const cert=checkCms(await read(sig),sf);
  if(/CN=Android Debug/i.test(cert.subject))throw Error("Debug signing certificate rejected.");
  const manifest=await read("META-INF/MANIFEST.MF");
  checkDigest(sections(sf)[0],"Digest-Manifest",manifest);
  const names=new Set();
  for(const entry of sections(manifest).slice(1)) {
    if(!entry.Name || names.has(entry.Name))throw Error("Invalid signed entry.");
    names.add(entry.Name);
    checkDigest(entry,"Digest",await read(entry.Name));
  }
  for(const part of Object.values(zip.files)){
    if(!part.dir && ![sig,sfName,"META-INF/MANIFEST.MF"].includes(part.name) && !names.has(part.name))
      throw Error("Unsigned data in the Android App Bundle.");
  }
  return cert.fingerprint256;
}
if (require.main===module) {
  verifyBundle(fs.readFileSync(process.argv[2])).then(fp=>console.log("Verified upload certificate SHA-256",fp))
    .catch(e=>{console.error(e.message);process.exitCode=1;});
}
module.exports={verifyBundle};
