import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

const databaseUrl = String(process.env.DATABASE_URL || "");
if (!databaseUrl) {
  console.log(JSON.stringify({ status: "BLOCKED", reason: "DATABASE_URL is not configured in this shell" }));
  process.exit(0);
}
const parsedUrl = new URL(databaseUrl);
assert.equal(parsedUrl.hostname, "127.0.0.1", "synthetic DB test must target local PostgreSQL only");
assert.equal(parsedUrl.port, "64549", "synthetic DB test must target isolated PG18 port 64549");

const pool = new Pool({ connectionString: databaseUrl, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000 });
const accountId = randomUUID();
const email = `perf-${accountId}@example.test`;

async function explain(client, text, values) {
  const started = performance.now();
  const result = await client.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${text}`, values);
  const elapsed = performance.now() - started;
  const plan = result.rows[0]["QUERY PLAN"][0];
  return { elapsed_ms: Number(elapsed.toFixed(2)), planning_ms: plan["Planning Time"], execution_ms: plan["Execution Time"], node: plan.Plan["Node Type"], rows: plan.Plan["Actual Rows"], shared_hit_blocks: plan.Plan["Shared Hit Blocks"] || 0 };
}

function summary(values) {
  const ordered = [...values].sort((a, b) => a - b);
  return { count: values.length, median_ms: Number(ordered[Math.floor((ordered.length - 1) * 0.5)].toFixed(2)), p95_ms: Number(ordered[Math.floor((ordered.length - 1) * 0.95)].toFixed(2)), max_ms: Number(Math.max(...values).toFixed(2)) };
}

try {
  const client = await pool.connect();
  try {
    await client.query("insert into accounts(id,email,display_name) values($1,$2,$3)", [accountId, email, "Synthetic Performance"]);
    await client.query("insert into creator_projects(account_id,kind,name,data) select $1, case when g%2=0 then 'widget' else 'scene' end, 'Synthetic project '||g, jsonb_build_object('synthetic',true,'ordinal',g) from generate_series(1,5000) g", [accountId]);
    await client.query("insert into user_media(account_id,folder,name,mime_type,size_bytes,storage_path,duration_ms) select $1, case when g%2=0 then 'videos' else 'clips' end, 'Synthetic media '||g, 'video/mp4', 1024, $2||'/'||g||'.mp4', 1000 from generate_series(1,2500) g", [accountId, accountId]);
    await client.query("insert into tool_jobs(account_id,kind,payload) select $1,'publisher_prepare',jsonb_build_object('synthetic',true,'ordinal',g) from generate_series(1,1000) g", [accountId]);
    await client.query("analyze creator_projects");
    await client.query("analyze user_media");
    await client.query("analyze tool_jobs");
    const projectPlan = await explain(client, "select id,kind,name,data,status,version,created_at,updated_at from creator_projects where account_id=$1 and status <> 'archived' order by updated_at desc limit $2 offset $3", [accountId, 51, 0]);
    const mediaPlan = await explain(client, "select id,folder,name,mime_type,size_bytes,storage_path,duration_ms,metadata,created_at,updated_at from user_media where account_id=$1 and folder=$2 order by created_at desc limit $3 offset $4", [accountId, "videos", 51, 0]);
    const jobPlan = await explain(client, "select id,kind,status,payload,result,error,created_at,updated_at from tool_jobs where account_id=$1 and kind=$2 order by created_at desc limit 50", [accountId, "publisher_prepare"]);
    const concurrentStarted = performance.now();
    const concurrent = await Promise.all(Array.from({ length: 50 }, async () => { const started = performance.now(); const result = await pool.query("select id from creator_projects where account_id=$1 and status <> 'archived' order by updated_at desc limit 50", [accountId]); return { count: result.rows.length, ms: performance.now() - started }; }));
    const concurrentElapsed = performance.now() - concurrentStarted;
    assert.ok(concurrent.every(result => result.count === 50));

    const lock1 = await pool.connect();
    const lock2 = await pool.connect();
    let lockWaitMs = null;
    try {
      await lock1.query("begin");
      await lock1.query("select id from accounts where id=$1 for update", [accountId]);
      await lock2.query("begin");
      const lockStarted = performance.now();
      await lock2.query("set local lock_timeout='2s'");
      const waiting = lock2.query("select id from accounts where id=$1 for update", [accountId]);
      await new Promise(resolve => setTimeout(resolve, 100));
      await lock1.query("commit");
      await waiting;
      lockWaitMs = performance.now() - lockStarted;
      await lock2.query("commit");
    } finally {
      await lock1.query("rollback").catch(() => {});
      await lock2.query("rollback").catch(() => {});
      lock1.release();
      lock2.release();
    }
    console.log(JSON.stringify({ status: "PASS", target: { host: parsedUrl.hostname, port: parsedUrl.port, version: (await client.query("select version()")).rows[0].version.match(/PostgreSQL [0-9.]+/)?.[0] || "unknown" }, synthetic_rows: { projects: 5000, media: 2500, jobs: 1000 }, plans: { projects: projectPlan, media: mediaPlan, jobs: jobPlan }, concurrency_50: { total_ms: Number(concurrentElapsed.toFixed(2)), query_ms: summary(concurrent.map(result => result.ms)) }, lock_probe: { wait_ms: Number(lockWaitMs.toFixed(2)) }, pool: { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount } }));
  } finally {
    await client.query("delete from accounts where id=$1", [accountId]).catch(() => {});
    client.release();
  }
} finally {
  await pool.end();
}
