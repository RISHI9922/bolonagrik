/** Native fallback: photo evidence is only available in the web build. */
import type { Evidence } from '@shared/complaint';

export const canPickPhoto = false;

/** Resolves null when the citizen cancels; rejects when the image is unusable. */
export async function pickPhoto(): Promise<Evidence | null> {
  return null;
}
