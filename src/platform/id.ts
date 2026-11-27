/**
 * A version 4 UUID for the browser. The reporter ID protects a person's complaints, so it is
 * made only from a secure random source and never from Math.random.
 */
export function createId(): string {
  const native = globalThis.crypto?.randomUUID?.();
  if (native) return native;
  // Pages served over plain HTTP lack randomUUID but still have getRandomValues.
  if (!globalThis.crypto?.getRandomValues) throw new Error('No secure random source is available.');
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
