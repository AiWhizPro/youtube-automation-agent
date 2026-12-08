const path = require("path");
const projectRoot = path.resolve(__dirname, "..");
function resolveRoot(key, fallback) {
  const value = String(process.env[key] || "").trim();
  return value ? path.resolve(value) : fallback;
}
function getStorageConfig() {
  const mode = String(process.env.NOIR_TRACE_STORAGE_MODE || "local").trim().toLowerCase();
  if (!["local", "cloud"].includes(mode)) throw new Error("Invalid Noir Trace storage mode");
  return Object.freeze({
    mode,
    projectRoot,
    configRoot: resolveRoot("NOIR_TRACE_CONFIG_ROOT", path.join(projectRoot, "config")),
    logRoot: resolveRoot("NOIR_TRACE_LOG_ROOT", path.join(projectRoot, "logs")),
    dataRoot: resolveRoot("NOIR_TRACE_DATA_ROOT", path.join(projectRoot, "data")),
    uploadRoot: resolveRoot("NOIR_TRACE_UPLOAD_ROOT", path.join(projectRoot, "uploads")),
    tempRoot: resolveRoot("NOIR_TRACE_TEMP_ROOT", path.join(projectRoot, "temp")),
    databasePath: resolveRoot("NOIR_TRACE_DB_PATH", path.join(projectRoot, "data", "youtube_automation.db")),
    localSyncRoot: resolveRoot("NOIR_TRACE_LOCAL_SYNC_ROOT", process.platform === "win32" ? "D:/Noir Trace Automation" : null)
  });
}
module.exports = { getStorageConfig };
