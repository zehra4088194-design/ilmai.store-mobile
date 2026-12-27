// Write a portable one-file launcher. Source and tooling are isolated in AppData.
const fs = require("node:fs");
const sha = process.argv[2];
if (!/^[a-f0-9]{40}$/.test(sha)) throw Error("Expected a full source revision");
const setup = [
  "$ErrorActionPreference='Stop'",
  "$ProgressPreference='SilentlyContinue'",
  "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12",
  "if (-not [Environment]::Is64BitOperatingSystem) {throw '64-bit Windows is required'}",
  "$dir=Join-Path $env:LOCALAPPDATA 'IlmAI Store'",
  "[void](New-Item -ItemType Directory -Force -Path $dir)",
  "$tmp=Join-Path $dir ([Guid]::NewGuid().ToString('N'))",
  "[void](New-Item -ItemType Directory -Path $tmp)",
  "$version='v24.14.0'",
  "$name='node-'+$version+'-win-x64'",
  "$file=$name+'.zip'",
  "$base='https://nodejs.org/dist/'+$version+'/'",
  "$node=Join-Path $dir $name",
  "$exe=Join-Path $node 'node.exe'",
  "if (!(Test-Path -LiteralPath $exe)) {" +
    "$archive=Join-Path $tmp $file;" +
    "Invoke-WebRequest -UseBasicParsing -Uri ($base+$file) -OutFile $archive;" +
    "$sumfile=Join-Path $tmp 'sums.txt';" +
    "Invoke-WebRequest -UseBasicParsing -Uri ($base+'SHASUMS256.txt') -OutFile $sumfile;" +
    "$hash=(Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant();" +
    "if (!(Select-String -LiteralPath $sumfile -SimpleMatch ($hash+'  '+$file))) {throw 'Node checksum mismatch'};" +
    "Expand-Archive -LiteralPath $archive -DestinationPath $tmp;" +
    "Move-Item -LiteralPath (Join-Path $tmp $name) -Destination $dir}",
  "$env:PATH=$node+';'+$env:PATH",
  "$revision='" + sha + "'",
  "$source=Join-Path $tmp 'app.zip'",
  "Invoke-WebRequest -UseBasicParsing -Uri ('https://codeload.github.com/zehra4088194-design/ilmai.store-mobile/zip/'+$revision) -OutFile $source",
  "Expand-Archive -LiteralPath $source -DestinationPath $tmp",
  "$app=Join-Path $tmp ('ilmai.store-mobile-'+$revision)",
  "Set-Location -LiteralPath $app",
  "& $exe 'scripts/build-android.cjs'",
  "$code=$LASTEXITCODE",
  "Set-Location -LiteralPath $dir",
  "if ($code -eq 0) {Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue}",
  "exit $code",
].join("; ");
const cmd = [
  "@echo off",
  "setlocal DisableDelayedExpansion",
  "title IlmAI Store - Android APK",
  "echo [1/6] Preparing IlmAI Store. This starts an Expo cloud build using your quota.",
  "echo Sign in through your browser if asked. Keep this window open.",
  'powershell.exe -NoLogo -NoProfile -Command "' + setup + '"',
  "if errorlevel 1 goto failed",
  "echo Success. Your IlmAI Store APK is in Downloads.",
  "timeout /t 12 >nul",
  "exit /b 0",
  ":failed",
  "echo Setup stopped. Check the error above and your Expo dashboard before retrying.",
  "pause",
  "exit /b 1",
  "",
].join("\r\n");
if (cmd.length > 8000) throw Error("Launcher exceeds cmd.exe command length");
fs.writeFileSync("Build-Store.cmd", cmd, "ascii");
