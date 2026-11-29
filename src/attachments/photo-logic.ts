/**
 * Taking or choosing a photo and preparing it for private storage. No native imports: the camera,
 * picker, image and file operations are passed in, so every path can be tested.
 */
import { PHOTO_LIMITS } from '../../shared/attachment.ts';
import type { Attachment, PhotoSource } from '../../shared/attachment.ts';

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
  fileSize?: number | null;
  mimeType?: string | null;
}

export type CameraPermission = 'granted' | 'denied' | 'blocked';

export interface PhotoDependencies {
  cameraSupported: boolean;
  requestCamera: () => Promise<CameraPermission>;
  /** Both resolve null when the person cancels. */
  openCamera: () => Promise<PickedImage | null>;
  openLibrary: () => Promise<PickedImage | null>;
  /** Re-encodes as JPEG, which also drops the camera's hidden details, including its location. */
  encode: (
    uri: string,
    resize: { width: number } | { height: number } | null,
    quality: number,
  ) => Promise<{ uri: string; width: number; height: number }>;
  /** Size in bytes, or null when there is no such file. */
  sizeOf: (uri: string) => number | null;
  /** Moves a prepared file into the app's private attachments folder. */
  keep: (uri: string, fileName: string) => Promise<void>;
  /** Removes a temporary file. Never throws. */
  discard: (uri: string) => void;
  createId: () => string;
  now?: () => Date;
}

export type PhotoError =
  | 'camera-denied'
  | 'camera-blocked'
  | 'camera-unavailable'
  | 'format'
  | 'too-large'
  | 'failed';

export type PhotoResult =
  | { status: 'added'; attachment: Attachment }
  | { status: 'cancelled' }
  | { status: 'error'; error: PhotoError };

const STILL_FORMATS = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

/** Tried in order until the file is small enough. */
const ATTEMPTS = [
  { edge: PHOTO_LIMITS.edge, quality: 0.82 },
  { edge: PHOTO_LIMITS.edge, quality: 0.65 },
  { edge: 1600, quality: 0.6 },
] as const;

const failure = (error: PhotoError): PhotoResult => ({ status: 'error', error });

/** Checks, shrinks and stores one image. The picked temporary file is removed in every case. */
export async function prepareImage(
  image: PickedImage,
  source: PhotoSource,
  deps: PhotoDependencies,
): Promise<PhotoResult> {
  const temporary: string[] = [image.uri];
  try {
    const type = image.mimeType?.toLowerCase();
    if (type && !STILL_FORMATS.includes(type)) return failure('format');
    if (!(image.width >= 1 && image.height >= 1)) return failure('format');
    const original = image.fileSize ?? deps.sizeOf(image.uri);
    if (original === null) return failure('failed');
    if (original > PHOTO_LIMITS.sourceBytes) return failure('too-large');

    for (const { edge, quality } of ATTEMPTS) {
      const longest = Math.max(image.width, image.height);
      const resize =
        longest <= edge ? null : image.width >= image.height ? { width: edge } : { height: edge };
      const encoded = await deps.encode(image.uri, resize, quality);
      temporary.push(encoded.uri);
      const bytes = deps.sizeOf(encoded.uri);
      if (!bytes) return failure('failed');
      if (bytes > PHOTO_LIMITS.bytes) continue;

      const id = deps.createId();
      const fileName = `${id}.jpg`;
      await deps.keep(encoded.uri, fileName);
      return {
        status: 'added',
        attachment: {
          id,
          fileName,
          width: Math.round(encoded.width),
          height: Math.round(encoded.height),
          bytes,
          source,
          addedAt: (deps.now?.() ?? new Date()).toISOString(),
        },
      };
    }
    return failure('too-large');
  } catch {
    return failure('failed');
  } finally {
    temporary.forEach((uri) => deps.discard(uri));
  }
}

export async function addPhoto(source: PhotoSource, deps: PhotoDependencies): Promise<PhotoResult> {
  let image: PickedImage | null;
  if (source === 'camera') {
    if (!deps.cameraSupported) return failure('camera-unavailable');
    try {
      const permission = await deps.requestCamera();
      if (permission !== 'granted') return failure(`camera-${permission}`);
      image = await deps.openCamera();
    } catch {
      return failure('camera-unavailable');
    }
  } else {
    // The system photo picker needs no permission: the person hands over only what they choose.
    try {
      image = await deps.openLibrary();
    } catch {
      return failure('failed');
    }
  }
  return image ? prepareImage(image, source, deps) : { status: 'cancelled' };
}

/** Stored files that no saved complaint and no unsent report refers to. */
export function unreferenced(stored: string[], ...referenced: string[][]): string[] {
  const kept = new Set(referenced.flat());
  return stored.filter((name) => !kept.has(name));
}
