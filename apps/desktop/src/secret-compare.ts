import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Constant-time comparison for shared secrets (IPC and LAN tokens).
 * Both sides are hashed first so inputs of different lengths do not leak
 * their length through an early return.
 */
export function secretsEqual(provided: unknown, expected: string): provided is string {
  if (typeof provided !== "string") return false;
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b) && provided.length === expected.length;
}
