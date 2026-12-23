import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { request } from "node:http";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

async function freePort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((ok, fail) => server.close(error => error ? fail(error) : ok()));
  return port;
}

export async function testReviewerHttp({ databaseUrl, ownerId, reviewerId, sessions, tokenKey }) {
  const port = await freePort();
  const temp = await mkdtemp(join(tmpdir(), "cfs-reviewer-http-"));
  const child = spawn(process.execPath, ["server.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: {
      ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
      ...(process.env.PATH ? { PATH: process.env.PATH } : {}),
      TEMP: temp, TMP: temp, TMPDIR: temp, HOST: "127.0.0.1", PORT: String(port), NODE_ENV: "test",
      DATABASE_URL: databaseUrl, DATABASE_SSL: "false",
      APP_BASE_URL: "https://cfs-zockt.de", PROVIDER_TOKEN_KEY: tokenKey,
      TIKTOK_REVIEW_ENABLED: "yes", TIKTOK_REVIEW_CLIENT_KEY: "synthetic-review-key",
      TIKTOK_REVIEW_CLIENT_SECRET: randomBytes(32).toString("hex"),
      TIKTOK_REVIEW_REDIRECT_URI: "https://cfs-zockt.de/api/auth/tiktok/callback",
      TIKTOK_REVIEW_OWNER_ACCOUNT_ID: ownerId, TIKTOK_REVIEWER_ACCOUNT_ID: reviewerId,
      TIKTOK_REVIEWER_EXPIRES_AT: new Date(Date.now() + 3600000).toISOString()
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  const call = (path, session, method = "GET") => new Promise((ok, fail) => {
    const req = request({ hostname: "127.0.0.1", port, path, method, headers: {
      host: "cfs-zockt.de", "x-forwarded-proto": "https", origin: "https://cfs-zockt.de",
      cookie: "cfs_session=" + session
    } }, res => {
      let body = "";
      res.setEncoding("utf8"); res.on("data", chunk => body += chunk);
      res.on("end", () => ok({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("error", fail); req.end();
  });
  try {
    await new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(Error("Local server startup timed out")), 20000);
      child.stdout.on("data", chunk => {
        if (String(chunk).includes("server listening")) { clearTimeout(timer); ok(); }
      });
      child.stderr.resume();
      child.once("error", error => { clearTimeout(timer); fail(error); });
      child.once("exit", () => { clearTimeout(timer); fail(Error("Local server exited")); });
    });
    const [owner, other, reviewer] = sessions;
    assert.equal((await call("/api/integrations/tiktok/review/availability", reviewer)).status, 200);
    assert.equal(JSON.parse((await call("/api/integrations/tiktok/review/availability", reviewer)).body).available, true);
    assert.equal(JSON.parse((await call("/api/integrations/tiktok/review/availability", other)).body).available, false);
    assert.equal((await call("/api/account/me", reviewer)).status, 200);
    for (const path of ["/api/admin/accounts", "/api/creator/projects", "/api/integrations/status",
      "/api/integrations/tiktok/start", "/auth/tiktok/callback"]) {
      assert.equal((await call(path, reviewer)).status, 403, path);
    }
    assert.equal((await call("/api/auth/tiktok/callback?state=invalid", reviewer)).status, 403);
    const start = await call("/api/integrations/tiktok/review/start", reviewer);
    assert.equal(start.status, 302);
    const authorization = new URL(start.headers.location);
    assert.equal(authorization.hostname, "www.tiktok.com");
    assert.equal(authorization.searchParams.get("scope"), "user.info.basic,user.info.profile,user.info.stats,video.list");
    assert.equal((await call("/api/account/me", owner)).status, 200);
    assert.equal((await call("/api/auth/logout", reviewer, "POST")).status, 200);
    assert.equal((await call("/api/integrations/tiktok/review/start", reviewer)).status, 403);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, "exit").catch(() => {});
    }
    const root = resolve(await realpath(tmpdir()));
    const target = resolve(await realpath(temp));
    if (!target.startsWith(root + sep + "cfs-reviewer-http-")) throw Error("Unsafe temporary directory");
    await rm(target, { recursive: true, force: true });
  }
}
