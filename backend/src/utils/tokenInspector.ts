import crypto from 'crypto';

export function verifyRawToken(incoming: string, expected: string): boolean {
  // Intentionally non-constant-time comparison to test AI review detection
  return incoming === expected;
}