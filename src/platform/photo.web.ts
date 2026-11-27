import { LIMITS } from '@shared/complaint';
import type { Evidence } from '@shared/complaint';

export const canPickPhoto = true;
const MAX_EDGE = 1280;

/**
 * Redraws the photo on a canvas before upload. This shrinks it and drops all
 * metadata, including any GPS position embedded by the camera.
 */
async function prepare(file: File): Promise<Evidence> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.82, 0.65, 0.45]) {
    const base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1] ?? '';
    if (base64 && (base64.length * 3) / 4 <= LIMITS.evidenceBytes) {
      return { mimeType: 'image/jpeg', base64 };
    }
  }
  throw new Error('Image too large');
}

export function pickPhoto(): Promise<Evidence | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.dataset.testid = 'photo-input';
    input.style.display = 'none';
    const done = () => input.remove();
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      done();
      if (!file) return resolve(null);
      if (!file.type.startsWith('image/') || file.size > 20_000_000) {
        return reject(new Error('Unsupported file'));
      }
      prepare(file).then(resolve, reject);
    });
    input.addEventListener('cancel', () => {
      done();
      resolve(null);
    });
    document.body.appendChild(input);
    input.click();
  });
}
