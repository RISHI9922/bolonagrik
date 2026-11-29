/**
 * Photos on a phone: the system camera, the system photo picker, and a private folder inside the app.
 * Nothing is uploaded and no storage permission is used. The web build has attachments.web.ts.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { PhotoSource } from '@shared/attachment';

import { addPhoto, prepareImage, unreferenced } from '@/attachments/photo-logic';
import type { PhotoDependencies, PhotoResult, PickedImage } from '@/attachments/photo-logic';
import { createId } from '@/platform/id';
import { storage } from '@/platform/storage';

export const canAttach = true;

const PENDING = 'bolonagrik.pendingPhoto';
const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };

function folder(): Directory {
  const directory = new Directory(Paths.document, 'attachments');
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

const first = (result: ImagePicker.ImagePickerResult): PickedImage | null =>
  result.canceled ? null : (result.assets[0] ?? null);

const dependencies: PhotoDependencies = {
  // Before Android 10 the camera library needs access to shared storage, which this app never asks for.
  cameraSupported: Platform.OS !== 'android' || Number(Platform.Version) >= 29,
  async requestCamera() {
    const answer = await ImagePicker.requestCameraPermissionsAsync();
    return answer.granted ? 'granted' : answer.canAskAgain ? 'denied' : 'blocked';
  },
  openCamera: async () => first(await ImagePicker.launchCameraAsync(OPTIONS)),
  openLibrary: async () => first(await ImagePicker.launchImageLibraryAsync(OPTIONS)),
  async encode(uri, resize, quality) {
    const context = ImageManipulator.manipulate(uri);
    if (resize) context.resize(resize);
    const image = await context.renderAsync();
    return image.saveAsync({ format: SaveFormat.JPEG, compress: quality });
  },
  sizeOf(uri) {
    const file = new File(uri);
    return file.exists ? file.size : null;
  },
  async keep(uri, fileName) {
    await new File(uri).move(new File(folder(), fileName));
  },
  discard(uri) {
    try {
      // Only this app's own temporary copies are removed, never anything of the person's.
      if (!uri.startsWith(Paths.cache.uri)) return;
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // A leftover temporary file is harmless; the system clears the cache.
    }
  },
  createId,
};

export async function attachPhoto(source: PhotoSource): Promise<PhotoResult> {
  // Android may close the app while the camera is open; this remembers what was being done.
  storage.session.set(PENDING, source);
  const result = await addPhoto(source, dependencies);
  storage.session.remove(PENDING);
  return result;
}

/** The photo taken or chosen just before Android restarted the app, if there is one. */
export async function recoverPhoto(): Promise<PhotoResult | null> {
  const source = storage.session.get(PENDING) as PhotoSource | null;
  if (!source) return null;
  storage.session.remove(PENDING);
  try {
    const pending = await ImagePicker.getPendingResultAsync();
    if (!pending || !('canceled' in pending)) return null;
    const image = first(pending);
    return image ? await prepareImage(image, source, dependencies) : null;
  } catch {
    return null;
  }
}

export const photoUri = (fileName: string) => new File(folder(), fileName).uri;

export function photoSize(fileName: string): number | null {
  return dependencies.sizeOf(photoUri(fileName));
}

export function storedPhotos(): string[] {
  return folder()
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .map((file) => file.name);
}

/** Deletes the named private files, except any that are still referred to. */
export function deletePhotos(names: string[], ...stillUsed: string[][]) {
  for (const name of unreferenced(names, ...stillUsed)) {
    try {
      const file = new File(folder(), name);
      if (file.exists) file.delete();
    } catch (error) {
      console.warn('Could not remove a photo file.', error);
    }
  }
}
