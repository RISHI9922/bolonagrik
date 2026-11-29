/** The web build attaches one photo through photo.web.ts; private phone storage does not exist there. */
import type { PhotoSource } from '@shared/attachment';

import type { PhotoResult } from '@/attachments/photo-logic';

export const canAttach = false;

export const attachPhoto = async (_source: PhotoSource): Promise<PhotoResult> => ({
  status: 'error',
  error: 'failed',
});
export const recoverPhoto = async (): Promise<PhotoResult | null> => null;
export const photoUri = (_fileName: string) => '';
export const photoSize = (_fileName: string): number | null => null;
export const storedPhotos = (): string[] => [];
export const deletePhotos = (_names: string[], ..._stillUsed: string[][]) => {};
