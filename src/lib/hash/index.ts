/**
 * Fast, deterministic 64-bit FNV-1a based data hashing algorithm.
 * Operates across all JavaScript runtimes (browser, Bun, Node) with zero external dependencies.
 * Produces a consistent 16-character hexadecimal string representation.
 */
export function generateDataHash(data: unknown): string {
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  let h1 = 0x811c9dc5;
  let h2 = 0x84222325;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ code, 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}
