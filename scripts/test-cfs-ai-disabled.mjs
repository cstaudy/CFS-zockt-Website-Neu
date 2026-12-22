import { spawn } from "node:child_process";

const port = 38900 + Math.floor(Math.random() * 500);
const child = spawn(process.execPath, ["server.js"], {
  cwd: process.cwd(),
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "" },
  stdio: "ignore"
});

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try { await fetch(`http://127.0.0.1:${port}/api/creator/cfs-ai/status`); return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("server did not start");
}

try {
  await waitForServer();
  const paths = [
    "/api/creator/cfs-ai/status",
    "/api/creator/cfs-ai/chat",
    "/api/creator/cfs-ai/proposals",
    "/api/admin/cfs-ai/design-factory/status"
  ];
  for (const path of paths) {
    for (const method of ["GET", "POST"]) {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { Cookie: "session=fake" } });
      const data = await response.json();
      if (response.status !== 410 || data.error !== "CFS_AI_DISABLED") throw new Error(`${method} ${path}: unexpected ${response.status}`);
    }
  }
  console.log(`CFS AI disabled API: PASS (${paths.length * 2} direct requests, 410 fail-closed)`);
} finally {
  child.kill();
}
