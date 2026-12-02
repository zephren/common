/**
 * Environment variable set exclusively when running inside the Electron desktop runtime.
 */
export const ELECTRON_ENV_VAR = "IS_ELECTRON";

/**
 * Environment variable carrying the per-launch random secret shared between
 * Electron main and backend-app to authorize local session bootstrap.
 */
export const ELECTRON_BOOTSTRAP_SECRET_ENV_VAR = "ELECTRON_BOOTSTRAP_SECRET";

/**
 * Request header used by the Electron renderer to present the per-launch
 * bootstrap secret to POST /api/auth/local-session.
 */
export const ELECTRON_BOOTSTRAP_HEADER = "X-Electron-Bootstrap-Secret";

/**
 * Electron IPC channel used by preload to fetch the per-launch bootstrap secret
 * from the main process without exposing it via renderer environment variables.
 */
export const ELECTRON_BOOTSTRAP_IPC_CHANNEL = "electron:get-bootstrap-secret";

/**
 * Determines whether the current code is running inside the Electron desktop app.
 * Checks the preload-injected runtime configuration in renderer contexts and the
 * `IS_ELECTRON` environment variable in Node/Bun/Electron main and preload contexts.
 */
export function isElectron(): boolean {
  // Check preload-exposed configuration in browser/renderer environments
  const runtimeGlobal = globalThis as typeof globalThis & {
    electronConfig?: { isElectron?: boolean };
  };
  if (runtimeGlobal.electronConfig?.isElectron === true) {
    return true;
  }

  // Check process environment variable in Node/Bun/Electron main/preload processes
  if (
    typeof process !== "undefined" &&
    process.env?.[ELECTRON_ENV_VAR] === "true"
  ) {
    return true;
  }

  return false;
}
