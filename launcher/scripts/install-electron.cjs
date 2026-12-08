"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const installer = path.join(__dirname, "..", "node_modules", "electron", "install.js");
if (!fs.existsSync(installer)) {
  console.error("Electron dependency is missing; run npm ci before the launcher start command.");
  process.exit(1);
}

const environment = { ...process.env };
delete environment.ELECTRON_RUN_AS_NODE;
const result = spawnSync(process.execPath, [installer], {
  env: environment,
  stdio: "inherit",
  windowsHide: true
});

if (result.error) {
  console.error(`Electron runtime installation failed: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
