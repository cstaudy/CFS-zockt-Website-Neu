const allowedDuringMaintenance = new Set([
  "/api/health",
  "/api/ready",
  "/api/public/status"
]);

export function maintenanceEnabled(env = process.env) {
  return String(env.CFS_MAINTENANCE_MODE || "").trim().toLowerCase() === "true";
}

export function maintenanceAllows(pathname) {
  return allowedDuringMaintenance.has(String(pathname || ""));
}

export function maintenanceBlocks(pathname) {
  const path = String(pathname || "");
  if (path.startsWith("/api/")) return !maintenanceAllows(path);
  return path.startsWith("/auth/") || path === "/auth";
}

export function maintenanceReadyPayload(env = process.env, version = "local") {
  return {
    ok: true,
    status: "maintenance",
    checks: {
      configuration: true,
      database: { configured: Boolean(env.DATABASE_URL), connected: false, skipped: true }
    },
    version
  };
}

export function maintenancePayload() {
  return {
    error: "MAINTENANCE_MODE",
    message: "Die Website befindet sich für einen sicheren Datenbankwechsel im Wartungsmodus.",
    retry_after_seconds: 300
  };
}
