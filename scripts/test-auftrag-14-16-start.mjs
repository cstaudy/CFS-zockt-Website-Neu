import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("./auftrag-14-16-start.ps1", import.meta.url), "utf8");

assert.match(script, /CFS_PG18_WINDOWS_ACCEPTANCE/);
assert.match(script, /CFS_LOCAL_SCHEMA_APPROVAL/);
assert.match(script, /SchemaPreflight/);
assert.match(script, /Dauerhafte lokale Schemaeinrichtung vorbereiten/);
assert.match(script, /127\\\.0\\\.0\\\.1|localhost/);
assert.match(script, /WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF\.sql/);
assert.match(script, /configure-local-platforms\.ps1/);
assert.match(script, /OBS read-only|OBS-Prüfung bleibt read-only/);
assert.match(script, /Launcherprüfung ist read-only/);
assert.match(script, /Website Studio öffnen/);
assert.match(script, /Shop-Verwaltung öffnen/);
assert.match(script, /Stop-ManagedWebsite/);
assert.doesNotMatch(script, /Pause-Menu|Enter zum Fortsetzen/);
assert.doesNotMatch(script, /CFS_LOCAL_SCHEMA_APPROVAL\s*=\s*['"]yes['"]/);
assert.doesNotMatch(script, /OBS_WRITE_ENABLED\s*=\s*['"]true['"]/i);

console.log("Auftrag 14.16 central local entrypoint contract: PASS");
