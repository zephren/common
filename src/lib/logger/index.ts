// Shared logger utility with fixed-length human-readable timestamps and process identifiers

/**
 * Resolves the default process identifier from the environment.
 * Uses `server-<INSTANCE_ID>` for load-balanced worker instances, falling back to `server`.
 */
function resolveDefaultIdentifier(): string {
  if (typeof process !== "undefined" && process.env?.INSTANCE_ID) {
    return `server-${process.env.INSTANCE_ID}`;
  }
  return "server";
}

let currentIdentifier = resolveDefaultIdentifier();

/**
 * Formats a Date into a fixed-length 23-character human-readable local timestamp:
 * `YYYY-MM-DD HH:mm:ss.SSS`
 */
export function formatLogTimestamp(date: Date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  const millis = String(date.getMilliseconds()).padStart(3, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${millis}`;
}

/**
 * Builds the standard log prefix: `[YYYY-MM-DD HH:mm:ss.SSS] [<identifier>]`
 */
export function formatLogPrefix(date: Date = new Date()): string {
  return `[${formatLogTimestamp(date)}] [${currentIdentifier}]`;
}

export const logger = {
  setIdentifier: (identifier: string) => {
    currentIdentifier = identifier;
  },
  getIdentifier: () => currentIdentifier,
  info: (...args: any[]) => console.log(formatLogPrefix(), ...args),
  warn: (...args: any[]) => console.warn(formatLogPrefix(), ...args),
  error: (...args: any[]) => console.error(formatLogPrefix(), ...args),
  debug: (...args: any[]) => console.debug(formatLogPrefix(), ...args),
  red: (value: any) => String(value),
  yellow: (value: any) => String(value),
  green: (value: any) => String(value),
  blue: (value: any) => String(value),
};
