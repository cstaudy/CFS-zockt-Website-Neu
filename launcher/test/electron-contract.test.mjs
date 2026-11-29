import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const main = await readFile(new URL("../main.js", import.meta.url), "utf8");
const preload = await readFile(new URL("../preload.js", import.meta.url), "utf8");
const installer = await readFile(new URL("../scripts/install-electron.cjs", import.meta.url), "utf8");
const runner = await readFile(new URL("../scripts/run-electron.cjs", import.meta.url), "utf8");
const html = await readFile(new URL("../renderer/index.html", import.meta.url), "utf8");
const packageJson = require("../package.json");

assert.equal(packageJson.devDependencies.electron, "45.5.0");
assert.match(packageJson.scripts.start, /run-electron\.cjs/);
assert.match(packageJson.scripts.smoke, /electron-smoke\.mjs/);
assert.match(packageJson.scripts.postinstall, /install-electron\.cjs/);
assert.match(main, /contextIsolation: true/);
assert.match(main, /nodeIntegration: false/);
assert.match(main, /sandbox: true/);
assert.match(main, /webSecurity: true/);
assert.match(main, /setWindowOpenHandler\(\(\) => \(\{ action: "deny" \}\)\)/);
assert.match(main, /will-navigate/);
assert.match(main, /senderFrame/);
assert.match(main, /IPC_UNTRUSTED_SENDER/);
assert.match(main, /launcher:get-state/);
assert.match(main, /shell\.openExternal/);
assert.match(preload, /contextBridge\.exposeInMainWorld\("cfsLauncher"/);
assert.doesNotMatch(preload, /exposeInMainWorld\("ipcRenderer"/);
assert.doesNotMatch(preload, /ipcRenderer\.send\(/);
assert.match(runner, /delete environment\.ELECTRON_RUN_AS_NODE/);
assert.match(installer, /delete environment\.ELECTRON_RUN_AS_NODE/);
assert.doesNotMatch(installer, /--no-sandbox/);
assert.match(html, /connect-src 'none'/);
assert.match(html, /object-src 'none'/);
assert.match(html, /cfs-zockt-mark-clean\.png/);

console.log("Electron security contract: local-only renderer, restricted preload bridge and Electron 45.5.0 pin passed.");
