/** A photograph kept privately on the phone and attached to one complaint. */
export const PHOTO_LIMITS = {
  count: 3,
  /** Longest side kept. Enough to read a street sign or see damage clearly. */
  edge: 2048,
  /** Largest saved file. */
  bytes: 3_000_000,
  /** Largest original accepted for processing. */
  sourceBytes: 40_000_000,
} as const;

export type PhotoSource = 'camera' | 'library';

export interface Attachment {
  id: string;
  /** Always "<id>.jpg", inside the app's private attachments folder. */
  fileName: string;
  width: number;
  height: number;
  bytes: number;
  source: PhotoSource;
  addedAt: string;
}
