/**
 * Utilities for client-side browser cookies.
 */

/**
 * Retrieves the value of a cookie by name from document.cookie.
 */
export function getCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const cookies = document.cookie.split(";");
  for (const cookie of cookies) {
    const [rawKey, ...rest] = cookie.trim().split("=");
    if (rawKey === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

/**
 * Checks whether a cookie is present in document.cookie.
 */
export function hasCookie(name: string): boolean {
  return getCookie(name) !== null;
}

/**
 * Sets a cookie in document.cookie.
 */
export function setCookie(
  name: string,
  value: string,
  days: number = 30,
  path: string = "/",
): void {
  if (typeof document === "undefined") {
    return;
  }
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=${path}; SameSite=Lax`;
}

/**
 * Clears/removes a cookie by name.
 */
export function deleteCookie(name: string, path: string = "/"): void {
  if (typeof document === "undefined") {
    return;
  }
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=${path}; SameSite=Lax`;
}
