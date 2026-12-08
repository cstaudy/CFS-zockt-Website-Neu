import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const script = join(root, "scripts", "test-powershell-syntax.ps1");
const candidates = process.platform === "win32"
  ? ["powershell.exe", "pwsh.exe", "powershell", "pwsh"]
  : ["pwsh"];

let host = null;
for (const candidate of candidates) {
  const probe = spawnSync(candidate, [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    "$PSVersionTable.PSVersion.ToString()"
  ], { stdio: "ignore", windowsHide: true });
  if (probe.status === 0) {
    host = candidate;
    break;
  }
}

if (!host) {
  console.error("PowerShell syntax check BLOCKED: kein PowerShell-Host (powershell.exe/pwsh) verfügbar.");
  process.exit(2);
}

const result = spawnSync(host, [
  "-NoProfile",
  "-NonInteractive",
  "-ExecutionPolicy",
  "Bypass",
  "-File",
  script
], { stdio: "inherit", windowsHide: true });

if (result.error) {
  console.error(`PowerShell syntax check failed to start: ${result.error.message}`);
  process.exit(2);
}
process.exit(result.status ?? 2);
