/**
 * The reporter ID is what protects a citizen's complaints, so it must come from
 * a secure random source, which the Android JavaScript engine lacks by default.
 */
import { randomUUID } from 'expo-crypto';

export function createId(): string {
  return randomUUID();
}
