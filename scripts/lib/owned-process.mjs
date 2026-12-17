import { spawn } from "node:child_process";

const isClosed = child => Boolean(child) && (
  (child.exitCode !== null && child.exitCode !== undefined) ||
  (child.signalCode !== null && child.signalCode !== undefined)
);

function waitForClose(child, timeoutMs) {
  if (isClosed(child)) return Promise.resolve(true);
  return new Promise(resolve => {
    let done = false;
    const finish = closed => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.removeListener("close", onClose);
      child.removeListener("error", onError);
      resolve(closed);
    };
    const onClose = () => finish(true);
    const onError = () => finish(isClosed(child));
    const timer = setTimeout(() => finish(isClosed(child)), timeoutMs);
    child.once("close", onClose);
    child.once("error", onError);
  });
}

function runTaskkill(pid, spawnProcess) {
  return new Promise(resolve => {
    let killer;
    try {
      killer = spawnProcess("taskkill.exe", ["/PID", String(pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore"
      });
    } catch { resolve(false); return; }
    let finished = false;
    const finish = success => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      killer.removeListener("close", onClose);
      killer.removeListener("error", onError);
      resolve(success);
    };
    const onClose = code => finish(code === 0);
    const onError = () => finish(false);
    const timer = setTimeout(() => {
      try { killer.kill(); } catch {}
      finish(false);
    }, 5000);
    killer.once("close", onClose);
    killer.once("error", onError);
  });
}

export async function terminateOwnedProcessTree(child, {
  platform = process.platform,
  spawnProcess = spawn,
  graceMs = 1500
} = {}) {
  if (!child || isClosed(child)) return true;
  if (!Number.isInteger(child.pid) || child.pid <= 0) {
    try { child.kill(); } catch {}
    return waitForClose(child, graceMs);
  }

  if (platform === "win32") {
    await runTaskkill(child.pid, spawnProcess);
    if (!isClosed(child)) {
      try { child.kill(); } catch {}
    }
    return waitForClose(child, graceMs);
  }

  try { process.kill(-child.pid, "SIGTERM"); }
  catch { try { child.kill("SIGTERM"); } catch {} }
  if (await waitForClose(child, graceMs)) return true;
  try { process.kill(-child.pid, "SIGKILL"); }
  catch { try { child.kill("SIGKILL"); } catch {} }
  return waitForClose(child, graceMs);
}

export function runOwnedProcess(executable, args = [], {
  cwd = process.cwd(),
  env = process.env,
  timeoutMs = 120_000,
  stdio = "inherit",
  captureOutput = false,
  maxOutputChars = 16_000,
  platform = process.platform,
  spawnProcess = spawn,
  terminateTree = terminateOwnedProcessTree
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error("INVALID_CHILD_TIMEOUT");
  if (!Number.isInteger(maxOutputChars) || maxOutputChars < 256) throw new Error("INVALID_CHILD_OUTPUT_LIMIT");
  return new Promise((resolve, reject) => {
    let child;
    let timedOut = false;
    let stdout = "";
    let stderr = "";
    const appendTail = (current, value) => (current + String(value)).slice(-maxOutputChars);
    let timer;
    try {
      child = spawnProcess(executable, args, {
        cwd,
        env,
        stdio: captureOutput ? ["ignore", "pipe", "pipe"] : stdio,
        windowsHide: true,
        detached: platform !== "win32"
      });
    } catch (error) {
      reject(error);
      return;
    }

    if (captureOutput) {
      child.stdout?.on("data", chunk => { stdout = appendTail(stdout, chunk.toString()); });
      child.stderr?.on("data", chunk => { stderr = appendTail(stderr, chunk.toString()); });
    }
    child.once("error", error => {
      clearTimeout(timer);
      if (captureOutput) {
        error.processOutput = { stdout, stderr };
        error.processTimedOut = timedOut;
      }
      reject(error);
    });
    child.once("close", (code, signal) => {
      clearTimeout(timer);
      resolve(captureOutput ? { code, signal, timedOut, stdout, stderr } : { code, signal, timedOut });
    });
    timer = setTimeout(() => {
      timedOut = true;
      Promise.resolve(terminateTree(child, { platform, spawnProcess })).catch(() => {
        try { child.kill(); } catch {}
      });
    }, timeoutMs);
  });
}
