import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [server, manifestText, worker, client, admin, creators] = await Promise.all([
  read("server.js"), read("cfs-admin.webmanifest"), read("pages/admin-service-worker.js"),
  read("assets/js/admin-pwa-v1.js"),
  read("pages/admin.html"), read("pages/admin-creators.html")
]);
const manifest = JSON.parse(manifestText);
assert.equal(manifest.start_url, "/pages/admin.html?source=installed_admin_app");
assert.equal(manifest.scope, "/pages/");
assert.equal(manifest.display, "standalone");
assert.match(server, /"cfs-admin\.webmanifest"/);
assert.match(admin, /<link rel="manifest" href="\/cfs-admin\.webmanifest">/);
assert.match(creators, /<link rel="manifest" href="\/cfs-admin\.webmanifest">/);
assert.match(client, /register\("\/pages\/admin-service-worker\.js", \{ scope: "\/pages\/"/);
assert.match(client, /beforeinstallprompt/);
assert.match(worker, /request\.method !== "GET"/);
assert.match(worker, /url\.pathname\.startsWith\("\/api\/"\)/);
assert.match(worker, /request\.mode !== "navigate"/);
assert.match(worker, /fetch\(request\)\.catch/);
assert.match(worker, /Anmeldedaten, Sitzungen und Admin-Daten werden nicht offline gespeichert/);
assert.match(worker, /cache-control.*no-store/);
assert.doesNotMatch(worker, /caches\.|localStorage|sessionStorage/);
console.log("Admin PWA contract: install manifest, scoped worker, network-only admin/API data, and generic offline page passed.");
