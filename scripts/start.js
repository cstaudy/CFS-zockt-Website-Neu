import { maintenanceEnabled } from "../src/maintenance-mode.js";
import { hostedRelease, assertReleaseSchemaReady } from "../src/release-migration-guard.js";

// Web startup never writes the schema or the migration ledger.
if (process.env.MIGRATION_BASELINE_ON_START === "yes") {
  throw new Error("Automatic migration baselines are forbidden. Run the manual verified-backup baseline command instead.");
}
if (hostedRelease() && !maintenanceEnabled()) await assertReleaseSchemaReady();
await import("../server.js");
