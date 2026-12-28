// Write a portable one-file launcher. Source and tooling are isolated in AppData.
const fs = require("node:fs");
const setup = [
  "$ErrorActionPreference='Stop'",
  "$ProgressPreference='SilentlyContinue'",
  "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12",
  "if (-not [Environment]::Is64BitOperatingSystem) {throw '64-bit Windows is required'}",
  "$lock=[System.Threading.Mutex]::new($false,'Local\\IlmAIStoreAndroidBuild')",
  "try {$acquired=$lock.WaitOne(0)} catch [System.Threading.AbandonedMutexException] {$acquired=$true}",
  "if (!$acquired) {throw 'Another IlmAI Store build is already running.'}",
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
  "$prep=Join-Path $env:ILMAI_SOURCE 'scripts/prepare-build.cjs'",
  "if (!(Test-Path -LiteralPath $prep)) {throw 'Extract the complete ZIP before starting.'}",
  "$revision=& $exe $prep $tmp",
  "if ($LASTEXITCODE -ne 0 -or $revision -notmatch '^[0-9a-f]{64}$') {throw 'Unable to stage app files.'}",
  "$env:ILMAI_STORE_REVISION=$revision",
  "Set-Location -LiteralPath (Join-Path $tmp 'app')",
  "if ($env:ILMAI_CHECK -eq '1') {& $exe 'scripts/build-android.cjs' '--check'} else {& $exe 'scripts/build-android.cjs'}",
  "$code=$LASTEXITCODE",
  "Set-Location -LiteralPath $dir",
  "if ($code -eq 0) {Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue}",
  "$lock.ReleaseMutex()",
  "exit $code",
].join("; ");
const cmd = [
  "@echo off",
  "setlocal DisableDelayedExpansion",
  'set "ILMAI_SOURCE=%~dp0"',
  'if not exist "%~dp0scripts\\prepare-build.cjs" set "ILMAI_SOURCE=%~dp0mobile"',
  'if not exist "%ILMAI_SOURCE%\\scripts\\prepare-build.cjs" goto missing',
  'set "ILMAI_CHECK=0"',
  'if /i "%~1"=="--check" set "ILMAI_CHECK=1"',
  "title IlmAI Store - Android APK",
  "echo [1/6] Preparing IlmAI Store. New builds use your Expo quota. Existing builds resume.",
  "echo Sign in through your browser if asked. Keep this window open.",
  'powershell.exe -NoLogo -NoProfile -Command "' + setup + '"',
  "if errorlevel 1 goto failed",
  'if "%ILMAI_CHECK%"=="1" exit /b 0',
  "echo Success. Your IlmAI Store APK is in Downloads.",
  "timeout /t 12 >nul",
  "exit /b 0",
  ":missing",
  "echo Extract the whole ZIP first. Keep Build-Store.cmd next to mobile.",
  "pause",
  "exit /b 1",
  ":failed",
  "echo Setup stopped. Check the error above and your Expo dashboard before retrying.",
  'if "%ILMAI_CHECK%"=="0" pause',
  "exit /b 1",
  "",
].join("\r\n");
if (cmd.length > 8000) throw Error("Launcher exceeds cmd.exe command length");
fs.writeFileSync("Build-Store.cmd", cmd, "ascii");
