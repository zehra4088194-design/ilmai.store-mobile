import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import launcher from "../scripts/build-android.cjs";
import verify from "../scripts/verify-aab.cjs";

const release = {
  status: "FINISHED", platform: "ANDROID", distribution:"STORE",
  appIdentifier:"store.ilmai.mobile", buildProfile:"production",
  app:{id:"store-project"},artifacts:{applicationArchiveUrl:"https://expo.dev/build.aab"}
};
test("Production build is a remote-signed Android store bundle with no submission",()=>{
  assert.equal(launcher.verifySettings().android.package, release.appIdentifier);
  assert.deepEqual(launcher.buildCommand(),["build","--profile","production","--platform","android","--non-interactive","--no-wait","--json"]);
  assert.equal(launcher.buildCommand(true).at(-1),"--freeze-credentials");
  assert.equal(launcher.artifact(release,"store-project"),release.artifacts.applicationArchiveUrl);
  for(const patch of [{platform:"IOS"},{distribution:"INTERNAL"},{buildProfile:"preview"},
    {appIdentifier:"store.ilmai.mobile.preview"},{app:{id:"other"}},
    {artifacts:{buildUrl:"https://expo.dev/wrong.apk?download=1"}},
    {artifacts:{buildUrl:"http://invalid.test/build.aab"}}])
      assert.throws(()=>launcher.artifact({...release,...patch},"store-project"));
});
test("An explicitly selected Expo account must be accessible",()=>{
  const who={status:"signed-in",actor:{displayName:"test"},accounts:[{name:"test"},{name:"team"}]};
  assert.equal(launcher.owner(who,"team"),"team");
  assert.throws(()=>launcher.owner(who,"another"));
});
const files={"BundleConfig.pb":"config","base/manifest/AndroidManifest.xml":"example","base/dex/classes.dex":"test only"};
async function bytes(zip){return zip.generateAsync({type:"nodebuffer"});}
test("A renamed APK or an unsigned AAB is never delivered",async()=>{
  const zip=new JSZip();
  zip.file("AndroidManifest.xml","test");
  await assert.rejects(verify.verifyBundle(await bytes(zip)),/Android App Bundle/);
  for(const [name,value] of Object.entries(files)) zip.file(name,value);
  await assert.rejects(verify.verifyBundle(await bytes(zip)),/signature/);
});
const available=spawnSync("openssl",["version"],{stdio:"ignore"}).status===0;
const digest=data=>createHash("sha256").update(data).digest("base64");
test("Check attached and detached CMS signatures and detect changed bundle files", {skip:!available},async t=>{
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),"ilmai-check-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const openssl=(...args)=>execFileSync("openssl",args,{cwd,stdio:"ignore"});
  openssl("req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=Temporary Test","-keyout","test.key","-out","test.pem");
  const mf="Manifest-Version: 1.0\r\n\r\n"+Object.entries(files).map(([name,data])=>"Name: "+name+"\r\nSHA-256-Digest: "+digest(data)+"\r\n\r\n").join("");
  const sf="Signature-Version: 1.0\r\nSHA-256-Digest-Manifest: "+digest(mf)+"\r\n\r\n";
  fs.writeFileSync(path.join(cwd,"test.sf"),sf);
  for(const flags of [[],["-nodetach"]]){
    openssl("cms","-sign","-binary","-in","test.sf","-signer","test.pem","-inkey","test.key","-outform","DER","-out","sig.der",...flags);
    const zip=new JSZip();
    for(const [name,data] of Object.entries(files))zip.file(name,data);
    zip.file("META-INF/MANIFEST.MF",mf).file("META-INF/UPLOAD.SF",sf).file("META-INF/UPLOAD.RSA",fs.readFileSync(path.join(cwd,"sig.der")));
    assert.match(await verify.verifyBundle(await bytes(zip)),/^[A-F0-9:]{95}$/);
    zip.file("base/dex/classes.dex","changed");
    await assert.rejects(verify.verifyBundle(await bytes(zip)),/digest/);
    zip.file("base/dex/classes.dex",files["base/dex/classes.dex"]).file("extra","another file");
    await assert.rejects(verify.verifyBundle(await bytes(zip)),/Unsigned/);
  }
});
test("Launcher starts in a new staging directory before npm installs packages", t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"ilmai-bootstrap-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const app=path.join(tmp,"app");
  execFileSync(process.execPath,["scripts/prepare-build.cjs",tmp]);
  assert.equal(fs.existsSync(path.join(app,"node_modules")),false);
  execFileSync(process.execPath,["--no-global-search-paths","-e","require('./scripts/build-android.cjs').verifySettings()"],{cwd:app});
});
