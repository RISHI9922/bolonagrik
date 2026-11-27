/**
 * Rebuilds an uploaded photo from the parts needed to show it, dropping camera data, GPS
 * positions, comments and anything appended after the picture. It checks the file's structure
 * and PNG checksums; it does not decode pixels. The web app already redraws photos before
 * upload; this covers requests that bypass the app.
 */
import { crc32 } from 'node:zlib';

import type { EvidenceType } from '../shared/complaint.ts';

const startsWith = (bytes: Buffer, text: string, at = 0) =>
  bytes.toString('latin1', at, at + text.length) === text;

function cleanJpeg(bytes: Buffer): Buffer | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const parts: Buffer[] = [bytes.subarray(0, 2)];
  let frame = false;
  let scan = false;
  let at = 2;
  while (at + 1 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1]!;
    if (marker === 0xff) {
      at += 1; // fill byte
      continue;
    }
    if (marker === 0xd9) {
      parts.push(bytes.subarray(at, at + 2));
      return frame && scan ? Buffer.concat(parts) : null;
    }
    if (at + 4 > bytes.length) return null;
    const end = at + 2 + bytes.readUInt16BE(at + 2);
    if (end < at + 4 || end > bytes.length) return null;
    const segment = bytes.subarray(at, end);

    if (marker === 0xe0) {
      // The JFIF header is kept without its optional thumbnail picture.
      if (startsWith(segment, 'JFIF\0', 4) && segment.length >= 18) {
        const header = Buffer.from(segment.subarray(0, 18));
        header.writeUInt16BE(16, 2);
        header[16] = 0;
        header[17] = 0;
        parts.push(header);
      }
    } else if (
      (marker === 0xe2 && startsWith(segment, 'ICC_PROFILE\0', 4)) || // colour profile
      (marker === 0xee && startsWith(segment, 'Adobe', 4)) || // needed to read colours correctly
      (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc8) || // frame and coding tables
      (marker >= 0xda && marker <= 0xdf) // scan, quantisation and restart definitions
    ) {
      parts.push(segment);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xcc) frame = true;
    }
    at = end;

    if (marker === 0xda) {
      // Compressed picture data runs until the next marker that is not a restart or stuffing.
      let next = at;
      while (next + 1 < bytes.length) {
        const following = bytes[next + 1]!;
        if (bytes[next] === 0xff && following !== 0x00 && following !== 0xff && (following < 0xd0 || following > 0xd7)) break;
        next += 1;
      }
      if (next + 1 >= bytes.length) return null;
      scan = next > at || scan;
      parts.push(bytes.subarray(at, next));
      at = next;
    }
  }
  return null;
}

const PNG_KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'cHRM', 'gAMA', 'iCCP', 'sBIT', 'sRGB', 'bKGD', 'pHYs']);

function cleanPng(bytes: Buffer): Buffer | null {
  const parts: Buffer[] = [bytes.subarray(0, 8)];
  let data = false;
  let at = 8;
  while (at + 12 <= bytes.length) {
    const end = at + 12 + bytes.readUInt32BE(at);
    if (end > bytes.length) return null;
    const type = bytes.toString('latin1', at + 4, at + 8);
    if (at === 8 && type !== 'IHDR') return null;
    if (crc32(bytes.subarray(at + 4, end - 4)) >>> 0 !== bytes.readUInt32BE(end - 4)) return null;
    if (PNG_KEEP.has(type)) parts.push(bytes.subarray(at, end));
    if (type === 'IDAT' && end - at > 12) data = true;
    if (type === 'IEND') return data ? Buffer.concat(parts) : null;
    at = end;
  }
  return null;
}

const WEBP_KEEP = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ICCP', 'ANIM', 'ANMF']);
/** VP8X flags that announce Exif and XMP metadata. */
const WEBP_METADATA_FLAGS = 0x08 | 0x04;

function cleanWebp(bytes: Buffer): Buffer | null {
  if (bytes.length < 12 || !startsWith(bytes, 'RIFF') || !startsWith(bytes, 'WEBP', 8)) return null;
  const end = 8 + bytes.readUInt32LE(4);
  if (end > bytes.length) return null;
  const parts: Buffer[] = [];
  let picture = false;
  let at = 12;
  while (at + 8 <= end) {
    const size = bytes.readUInt32LE(at + 4);
    if (at + 8 + size > end) return null;
    const type = bytes.toString('latin1', at, at + 4);
    if (WEBP_KEEP.has(type)) {
      const chunk = Buffer.alloc(8 + size + (size % 2));
      bytes.copy(chunk, 0, at, at + 8 + size);
      if (type === 'VP8X' && size > 0) chunk[8] = chunk[8]! & ~WEBP_METADATA_FLAGS;
      parts.push(chunk);
      if (size > 0 && (type === 'VP8 ' || type === 'VP8L' || type === 'ANMF')) picture = true;
    }
    at += 8 + size + (size % 2);
  }
  if (!picture) return null;
  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...parts]);
  const head = Buffer.from('RIFF\0\0\0\0', 'latin1');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

/** Returns the cleaned picture, or null when the file is damaged or incomplete. */
export function sanitizeImage(bytes: Buffer, mimeType: EvidenceType): Buffer | null {
  if (mimeType === 'image/jpeg') return cleanJpeg(bytes);
  if (mimeType === 'image/png') return cleanPng(bytes);
  return cleanWebp(bytes);
}
