import { releaseManifest } from "../src/release-migration-guard.js";

const { entries, digest } = await releaseManifest();
console.log(JSON.stringify({ migrations: entries.length, sha256: digest }));
